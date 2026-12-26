/**
 * Rutes de compartits (docs/10).
 *
 * Dues superfícies molt diferents:
 *
 * - `/api/v1/shares` — qui té compte crea, llista i revoca enllaços.
 * - `/s/:token` — **la pàgina pública**, sense compte, amb les seves pròpies regles de
 *   capçaleres i de registre.
 */

import { isShareViewLimit } from '@fem-ho/contracts';
import { createHash } from 'node:crypto';
import { sql } from 'kysely';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { auditedTransaction } from '../audit/audited-transaction.js';
import { PolicyError, unauthenticated } from '../policy/errors.js';
import type { Principal } from '../policy/principal.js';
import { addComment, listComments, type Comment } from '../services/comments.js';
import {
  listChecklists,
  updateChecklistItem,
  type ChecklistView,
  type ChecklistItemView,
} from '../services/checklists.js';
import {
  createShare,
  getShare,
  guestPrincipal,
  listAccesses,
  listShares,
  openShare,
  revokeShare,
  updateShare,
  type SharePermission,
} from '../services/shares.js';
import { getTask } from '../services/tasks.js';
import { principalOf } from './auth.js';

/**
 * Les capçaleres pròpies de `/s/*`.
 *
 * El `Referrer-Policy: no-referrer` **no és aquí**: el posa el hook central d'`app.ts`
 * per a tot el que comenci per `/s/`. Si es posés a la ruta, el hook —que corre
 * després— el sobreescriuria amb el valor per defecte i el token acabaria viatjant al
 * referent d'un servidor de tercers (docs/10 §4).
 */
const PUBLIC_HEADERS = {
  // Una pàgina compartida no s'ha d'indexar ni guardar a cap memòria cau compartida.
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

/**
 * El token, anonimitzat per als registres.
 *
 * "El token **no** ha d'aparèixer als registres del servidor" (docs/10 §4). Es registra
 * un resum curt: prou per correlacionar dues línies del mateix enllaç, insuficient per
 * reconstruir-lo.
 */
export function anonymiseToken(token: string): string {
  return createHash('sha256').update(token).digest('hex').slice(0, 8);
}

// Un valor mal escrit no equival a treure el límit d'un enllaç.
function viewLimit(value: unknown): number | null {
  if (value == null) return null;
  if (isShareViewLimit(value)) return value;
  throw new PolicyError(
    'invalid-share-views',
    'Invalid visit limit',
    422,
    'Use a positive integer for max_views.',
  );
}

async function handle<T>(
  app: FastifyInstance,
  request: FastifyRequest,
  reply: FastifyReply,
  work: (principal: Principal) => Promise<T>,
): Promise<T | undefined> {
  try {
    if (app.connection === undefined) throw unauthenticated('The instance has no database.');
    return await work(await principalOf(app, request));
  } catch (error) {
    if (error instanceof PolicyError) {
      void reply
        .code(error.status)
        .type('application/problem+json')
        .send(error.toProblem(request.url));
      return undefined;
    }
    throw error;
  }
}

/**
 * El secret arriba com a funció i no com a valor: així no es llegeix del disc fins que
 * hi ha de debò una petició de compartits (veure `app.ts`).
 */
export type SecretProvider = () => string;

export function registerShareRoutes(app: FastifyInstance, secret: SecretProvider): void {
  app.get('/api/v1/shares', async (request, reply) =>
    handle(app, request, reply, async (principal) => ({
      data: await listShares(app.connection!.db, principal),
    })),
  );

  app.get<{ Params: { id: string } }>('/api/v1/shares/:id', async (request, reply) =>
    handle(app, request, reply, async (principal) =>
      getShare(app.connection!.db, principal, request.params.id),
    ),
  );

  app.patch<{ Params: { id: string } }>('/api/v1/shares/:id', async (request, reply) =>
    handle(app, request, reply, async (principal) => {
      const input = (request.body ?? {}) as Record<string, unknown>;
      return auditedTransaction(app.connection!.db, principal, (ctx) =>
        updateShare(ctx, principal, request.params.id, {
          permission:
            input.permission === 'view' ||
            input.permission === 'check' ||
            input.permission === 'comment'
              ? input.permission
              : undefined,
          expires_at:
            'expires_at' in input ? ((input.expires_at as string | null) ?? null) : undefined,
          max_views: 'max_views' in input ? viewLimit(input.max_views) : undefined,
          require_name: typeof input.require_name === 'boolean' ? input.require_name : undefined,
          password: 'password' in input ? ((input.password as string | null) ?? null) : undefined,
        }),
      );
    }),
  );

  app.get<{ Params: { id: string } }>('/api/v1/shares/:id/accesses', async (request, reply) =>
    handle(app, request, reply, async (principal) => ({
      data: await listAccesses(app.connection!.db, principal, request.params.id),
    })),
  );

  app.post('/api/v1/shares', async (request, reply) =>
    handle(app, request, reply, async (principal) => {
      const body = (request.body ?? {}) as Record<string, unknown>;
      const result = await auditedTransaction(
        app.connection!.db,
        principal,
        (ctx) =>
          createShare(
            ctx,
            principal,
            {
              task_id: typeof body.task_id === 'string' ? body.task_id : undefined,
              checklist_id: typeof body.checklist_id === 'string' ? body.checklist_id : undefined,
              permission:
                typeof body.permission === 'string'
                  ? (body.permission as SharePermission)
                  : undefined,
              password: typeof body.password === 'string' ? body.password : undefined,
              require_name: body.require_name === true,
              expires_at: typeof body.expires_at === 'string' ? body.expires_at : null,
              max_views: viewLimit(body.max_views),
            },
            secret(),
          ),
        { engine: app.connection!.engine },
      );

      /**
       * **L'URL sencer va aquí i enlloc més.** El token no es pot recuperar del
       * `token_hmac`: si l'usuari el perd, ha de crear-ne un de nou, i la interfície
       * l'hi ha de dir en aquest moment (docs/10 §6).
       */
      void reply.code(201);
      return {
        url: `${app.config.baseUrl ?? ''}/s/${result.token}`,
        token: result.token,
        share: result.share,
      };
    }),
  );

  app.delete('/api/v1/shares/:id', async (request, reply) =>
    handle(app, request, reply, async (principal) => {
      const { id } = request.params as { id: string };
      await auditedTransaction(
        app.connection!.db,
        principal,
        (ctx) => revokeShare(ctx, principal, id),
        { engine: app.connection!.engine },
      );
      void reply.code(204);
      return undefined;
    }),
  );

  registerPublicRoutes(app, secret);
}

function registerPublicRoutes(app: FastifyInstance, secret: SecretProvider): void {
  /**
   * Obrir un enllaç.
   *
   * És un `POST` i no un `GET` perquè hi pot anar la contrasenya i el nom, i perquè
   * **incrementa el comptador de visites**: un `GET` que compta visites el dispararien
   * els precarregadors dels navegadors i els previsualitzadors de missatgeria.
   */
  app.post('/s/:token', async (request, reply) => {
    void reply.headers(PUBLIC_HEADERS);

    if (app.connection === undefined) {
      void reply.code(503).send({ error: 'The instance has no database.' });
      return;
    }

    const { token } = request.params as { token: string };
    const body = (request.body ?? {}) as { password?: string; name?: string };

    // El token no arriba mai als registres sencer.
    request.log.info({ share: anonymiseToken(token) }, 'obrint un enllaç compartit');

    const result = await auditedTransaction(
      app.connection.db,
      systemPrincipal(),
      (ctx) =>
        openShare(
          ctx,
          {
            token,
            password: typeof body.password === 'string' ? body.password : undefined,
            name: typeof body.name === 'string' ? body.name : undefined,
          },
          secret(),
        ),
      { engine: app.connection.engine },
    );

    if (!result.ok) {
      if (result.reason === 'locked') {
        void reply
          .code(429)
          .header('Retry-After', String(Math.ceil((result.retryAfterMs ?? 60_000) / 1000)))
          .send({ reason: 'locked' });
        return;
      }

      /**
       * `401` i **la mateixa forma** tant si l'enllaç existeix com si no. Un `404` per a
       * un i un `401` per a l'altre deixaria enumerar-los (docs/10 §4).
       */
      void reply.code(401).send({ reason: result.reason });
      return;
    }

    const guest = guestPrincipal(result.share, result.guestRef, result.guestName);
    let content: Record<string, unknown>;
    try {
      content = await loadSharedContent(app, guest, result.share);
    } catch (error) {
      // Una tasca retirada o que ja no pot veure qui la compartia tampoc
      // està disponible per al convidat. No enviem detalls interns d'àmbit.
      if (!(error instanceof PolicyError)) throw error;
      void reply.code(401).send({ reason: 'needs_password' });
      return;
    }

    void reply.code(200);
    return {
      permission: result.share.permission,
      visit: result.visit,
      guest_ref: result.guestRef,
      guest_label: guest.label,
      ...content,
    };
  });

  // Els clients antics poden fer el primer gest sense haver obert la pàgina.
  // El navegador ja du el comprovant de visita i no ha de gastar-ne cap més.
  app.post('/s/:token/items/:itemId', (request, reply) => act(request, reply, 'check'));
  app.post('/s/:token/comments', (request, reply) => act(request, reply, 'comment'));

  async function act(request: FastifyRequest, reply: FastifyReply, action: 'check' | 'comment') {
    void reply.headers(PUBLIC_HEADERS);
    if (app.connection === undefined) {
      void reply.code(503).send({ error: 'The instance has no database.' });
      return;
    }
    const { token, itemId } = request.params as { token: string; itemId?: string };
    const body = (request.body ?? {}) as Record<string, unknown>;
    if (action === 'check' && typeof body.done !== 'boolean') {
      void reply.code(422).send({ reason: 'done-required' });
      return;
    }
    if (body.visit !== undefined && typeof body.visit !== 'string') {
      void reply.code(401).send({ reason: 'unavailable' });
      return;
    }
    request.log.info({ share: anonymiseToken(token), action }, 'acció del convidat');

    const opened = await auditedTransaction(
      app.connection.db,
      systemPrincipal(),
      (ctx) =>
        openShare(
          ctx,
          {
            token,
            visit: typeof body.visit === 'string' ? body.visit : undefined,
            name: typeof body.name === 'string' ? body.name : undefined,
            password: typeof body.password === 'string' ? body.password : undefined,
          },
          secret(),
        ),
      { engine: app.connection.engine },
    );

    if (!opened.ok) {
      void reply.code(401).send({ reason: opened.reason });
      return;
    }

    const guest = guestPrincipal(opened.share, opened.guestRef, opened.guestName);
    const options = { engine: app.connection.engine };
    try {
      if (action === 'comment') {
        const taskId = opened.share.task_id;
        if (!taskId || !guest.capabilities.has('comments:write')) {
          void reply.code(403).send({ reason: 'read-only' });
          return;
        }
        const comment = typeof body.body === 'string' ? body.body : '';
        const result = await auditedTransaction(
          app.connection.db,
          guest,
          (ctx) => addComment(ctx, guest, taskId, comment),
          options,
        );
        void reply.code(201);
        return publicComment(result);
      }
      if (!itemId || !guest.capabilities.has('checklists:write')) {
        void reply.code(403).send({ reason: 'read-only' });
        return;
      }
      const result = await auditedTransaction(
        app.connection.db,
        guest,
        (ctx) => updateChecklistItem(ctx, guest, itemId, { done: body.done === true }),
        options,
      );
      return { item: publicItem(result.item), cascade: result.cascade };
    } catch (error) {
      if (error instanceof PolicyError) {
        void reply.code(error.status).send({ reason: error.type });
        return;
      }
      throw error;
    }
  }
}

// La pàgina pública no necessita els identificadors d'autors, els camps
// interns de la tasca ni el nom de la tasca mare d'una llista compartida.
function publicComment({ id, body, guest_name }: Comment) {
  return { id, body, guest_name };
}

function publicItem({ id, text, done }: ChecklistItemView) {
  return { id, text, done };
}

function publicChecklist({ id, name, items }: ChecklistView) {
  return { id, name, items: items.map(publicItem) };
}

/**
 * El principal amb què s'obre un enllaç.
 *
 * Obrir-lo escriu —el comptador de visites i la fila d'accés— i per tant necessita un
 * principal. **No és el convidat**: el convidat encara no existeix quan es fa aquesta
 * escriptura, i donar-li un principal abans d'haver validat la contrasenya seria
 * exactament al revés del que toca.
 */
function systemPrincipal(): Principal {
  return {
    kind: 'user',
    userId: '',
    capabilities: new Set(),
    scopeIds: new Set(),
    source: 'share',
  };
}

/** El contingut que veu el convidat, retallat al que l'enllaç deixa veure. */
async function loadSharedContent(
  app: FastifyInstance,
  guest: Principal,
  share: { task_id: string | null; checklist_id: string | null; permission: SharePermission },
): Promise<Record<string, unknown>> {
  const db = app.connection!.db;

  // El convidat travessa la MATEIXA capa de servei que tothom (regla 8): actua en nom
  // de qui va crear l'enllaç, i l'abast el marca l'enllaç.
  const owner = guest;

  if (share.task_id !== null) {
    const task = await getTask(db, owner, share.task_id);
    return {
      task: {
        id: task.id,
        title: task.title,
        description: task.description,
        ai_instructions: null,
      },
      checklists: (await listChecklists(db, owner, share.task_id)).map(publicChecklist),
      comments:
        share.permission === 'comment'
          ? (await listComments(db, owner, share.task_id)).map(publicComment)
          : [],
    };
  }

  /**
   * Compartir una llista sola: se'n busca la tasca mare per poder-la llegir, i es
   * retalla a la llista que l'enllaç diu. `listChecklists` va per tasca perquè és com
   * es llegeixen sempre, i afegir-hi un filtre per llista només per a aquest cas seria
   * un paràmetre que gairebé mai s'hi passa.
   */
  const found = await sql<{ task_id: string }>`
    SELECT task_id FROM checklists WHERE id = ${share.checklist_id} AND deleted_at IS NULL
  `.execute(db);
  const taskId = found.rows[0]?.task_id;
  if (taskId === undefined) return { checklists: [], comments: [] };

  const totes = await listChecklists(db, owner, taskId);
  return {
    checklists: totes
      .filter((checklist) => checklist.id === share.checklist_id)
      .map(publicChecklist),
    comments: [],
  };
}
