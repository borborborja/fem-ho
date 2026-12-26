/**
 * El perfil i les preferències de qui pregunta. docs/02 §9, docs/05 §4.
 *
 * **Aquí es toca només el compte propi.** El brief és explícit (línia 42): al Perfil no
 * s'editen els altres. Els altres usuaris es gestionen des d'Admin, que és una altra
 * capacitat (`users:manage`) i un altre servei.
 */

import { sql } from 'kysely';
import type { UserScopeMode } from '../policy/scope-mode.js';
import type { Mailbox } from '../policy/mailbox.js';
import type { AuditContext } from '../audit/audited-transaction.js';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { dbBool, isTrue } from '../db/bool.js';
import { LOCALES, WEEK_START_CHOICES, type WeekStartChoice } from '@fem-ho/contracts';
import type { MigrationDb } from '../db/migration-db.js';
import { PolicyError, notFound } from '../policy/errors.js';
import type { Principal } from '../policy/principal.js';

export const THEMES = ['system', 'light', 'dark'] as const;
export const ACCENTS = ['default', 'soft', 'mono-warm', 'mono-cool'] as const;
export const INBOX_POSITIONS = ['left', 'right', 'below'] as const;

export type Theme = (typeof THEMES)[number];
export type Accent = (typeof ACCENTS)[number];
export type InboxPosition = (typeof INBOX_POSITIONS)[number];

export interface UserProfile {
  id: string;
  email: string | null;
  name: string;
  role: 'admin' | 'member';
  kind: 'human' | 'ai' | 'caldav_only';
  timezone: string;
  locale: string;
  theme: Theme;
  accent: Accent;
  avatar_color: string | null;
}

/** Els dos comportaments possibles en esborrar una tasca feta des d'una cita. */
/** Els dos modes que pot triar una persona. La instància pot acotar-ho (`policy/scope-mode.ts`). */
export const USER_SCOPE_MODES = ['single', 'multi'] as const;

export const EVENT_TASK_DELETED = ['return_to_inbox', 'hide_from_inbox'] as const;
export type EventTaskDeleted = (typeof EVENT_TASK_DELETED)[number];

export function isEventTaskDeleted(value: unknown): value is EventTaskDeleted {
  return typeof value === 'string' && (EVENT_TASK_DELETED as readonly string[]).includes(value);
}

export interface UserSettings {
  done_cleared_at: string | null;
  inbox_position: InboxPosition;
  inbox_show_overdue: boolean;
  /** De quin calaix es veu la bústia: el propi, el compartit, o tot. */
  inbox_origin: Mailbox;
  collapsed_groups: string[];
  /** Fonts que aquest usuari no vol veure al calendari. Veure la migració 006. */
  hidden_calendar_ids: string[];
  /** `auto` segueix l'idioma; `monday` i `sunday` manen per damunt. Veure migració 007. */
  week_start: WeekStartChoice;
  /**
   * Amb quina lent es veu l'app: àmbits a la barra, o projectes de l'àmbit on ets.
   *
   * **`null` vol dir que no ho ha dit mai** —el wizard no li ha sortit— i no «vol multi».
   * La distinció és el que fa que el wizard sàpiga a qui ha de sortir sense una segona
   * columna. Qui decideix de debò és `policy/scope-mode.ts`, amb el que digui la
   * instància. Veure migració 015.
   */
  scope_mode: UserScopeMode | null;
  show_task_time: boolean;
  calendar_task_suggestions: boolean;
  doing_auto_stop_minutes: number | null;
  show_reports: boolean;
  show_calendar_widget: boolean;
  show_overdue_section: boolean;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  daily_digest_at: string | null;
  /**
   * Deixar que la meva cara surti de Gravatar.
   *
   * Només compta si la instància ho té encès. **És el meu correu el que es converteix en
   * hash i viatja**, no el de qui administra, i per això la casella és meva.
   */
  gravatar: boolean;
  /**
   * Què li passa a la cita quan s'esborra la tasca que en va sortir.
   *
   * `return_to_inbox` —el defecte— la torna a la bústia: esborrar es llegeix com a
   * desfer. `hide_from_inbox` la deixa fora: "d'això ja me n'he ocupat". Segueix al
   * calendari en tots dos casos.
   */
  event_task_deleted: EventTaskDeleted;
}

const PROFILE_COLUMNS = sql`
  id, email, name, role, kind, timezone, locale, theme, accent, avatar_color
`;

export async function getProfile(db: MigrationDb, userId: string): Promise<UserProfile> {
  const found = await sql<UserProfile>`
    SELECT ${PROFILE_COLUMNS} FROM users WHERE id = ${userId} AND deleted_at IS NULL
  `.execute(db);
  const row = found.rows[0];
  if (row === undefined) throw notFound('user', userId);
  return row;
}

export interface UpdateProfileInput {
  name?: string | undefined;
  timezone?: string | undefined;
  locale?: string | undefined;
  theme?: string | undefined;
  accent?: string | undefined;
  avatar_color?: string | null | undefined;
}

/**
 * **Els valors d'enum es validen aquí i no només al CHECK de la base.**
 *
 * Un `theme: 'fosc'` passaria el tipus de TypeScript si vingués de fora i petaria com a
 * violació de CHECK, que és un 500 que no explica res. Rebutjar-lo amb la llista de
 * valors vàlids és el que permet corregir en comptes de reintentar (docs/05 §3).
 */
export async function updateProfile(
  ctx: AuditContext,
  principal: Principal,
  input: UpdateProfileInput,
): Promise<UserProfile> {
  const before = await getProfile(ctx.tx, principal.userId);

  const name = input.name?.trim() ?? before.name;
  if (name === '') {
    throw new PolicyError('name-required', 'Name required', 422, 'El nom no pot quedar buit.');
  }

  const theme = pickEnum('theme', input.theme, THEMES, before.theme);
  const accent = pickEnum('accent', input.accent, ACCENTS, before.accent);
  const timezone = input.timezone ?? before.timezone;
  /**
   * L'idioma es valida com el tema i l'accent, i no s'acceptava res.
   *
   * Era l'únic camp d'enum del perfil que passava sense mirar: un `PATCH` amb
   * `locale: 'klingon'` es desava, i el client hi cauria a la reserva sense saber mai
   * per què. Ara el rebuig diu quins hi ha.
   */
  const locale = pickEnum('locale', input.locale, LOCALES, before.locale);
  const avatarColor = input.avatar_color === undefined ? before.avatar_color : input.avatar_color;

  // Un fus que no existeix deixaria totes les vistes de calendari en un estat
  // incomprensible; `Intl` és qui sap quins existeixen de veritat.
  if (input.timezone !== undefined && !isValidTimezone(timezone)) {
    throw new PolicyError(
      'invalid-timezone',
      'Invalid timezone',
      422,
      `"${timezone}" is not a time zone. Use an IANA name, such as Europe/Madrid.`,
      { value: timezone },
    );
  }

  const igual =
    name === before.name &&
    theme === before.theme &&
    accent === before.accent &&
    timezone === before.timezone &&
    locale === before.locale &&
    avatarColor === before.avatar_color;
  if (igual) {
    ctx.noChange();
    return before;
  }

  await sql`
    UPDATE users SET name = ${name}, timezone = ${timezone}, locale = ${locale},
                     theme = ${theme}, accent = ${accent}, avatar_color = ${avatarColor},
                     updated_at = ${ctx.now}, version = version + 1
    WHERE id = ${principal.userId}
  `.execute(ctx.tx);

  ctx.record({
    entityType: 'user',
    entityId: principal.userId,
    verb: 'updated',
    changes: {
      name: { from: before.name, to: name },
      theme: { from: before.theme, to: theme },
      accent: { from: before.accent, to: accent },
    },
  });

  return getProfile(ctx.tx, principal.userId);
}

function pickEnum<T extends string>(
  field: string,
  value: string | undefined,
  allowed: readonly T[],
  fallback: T,
): T {
  if (value === undefined) return fallback;
  if ((allowed as readonly string[]).includes(value)) return value as T;
  throw new PolicyError(
    'invalid-value',
    'Invalid value',
    422,
    `"${value}" is not a ${field} value. The valid ones are: ${allowed.join(', ')}.`,
    { value: String(value), field, allowed: allowed.join(', ') },
  );
}

function isValidTimezone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Canvi de contrasenya.
 *
 * **Demana l'actual encara que hi hagi sessió.** Una sessió oberta en un ordinador
 * compartit no és prova d'identitat suficient per canviar la credencial que obre totes
 * les altres.
 *
 * I **revoca la resta de sessions**: si algú ha canviat la contrasenya és perquè sospita
 * que algú altre la sabia, i deixar-li les sessions obertes buida el gest de sentit.
 */
export async function changePassword(
  ctx: AuditContext,
  principal: Principal,
  input: { current?: string | undefined; next?: string | undefined },
): Promise<{ revoked_sessions: number }> {
  const found = await sql<{ password_hash: string | null }>`
    SELECT password_hash FROM users WHERE id = ${principal.userId} AND deleted_at IS NULL
  `.execute(ctx.tx);
  const row = found.rows[0];
  if (row === undefined) throw notFound('user', principal.userId);

  if (input.next === undefined || input.next.length < 10) {
    throw new PolicyError(
      'password-too-short',
      'Password too short',
      422,
      'The password has to be at least 10 characters.',
    );
  }

  const correcta = await verifyPassword(input.current ?? '', row.password_hash);
  if (!correcta) {
    throw new PolicyError(
      'wrong-password',
      'Wrong password',
      403,
      'The current password is not correct.',
    );
  }

  await sql`
    UPDATE users SET password_hash = ${await hashPassword(input.next)},
                     updated_at = ${ctx.now}, version = version + 1
    WHERE id = ${principal.userId}
  `.execute(ctx.tx);

  // Només la sessió autenticada que acaba de confirmar la contrasenya pot continuar.
  // No acceptem cap identificador de sessió al cos de la petició.
  const keepCurrent =
    principal.credentialType === 'session' && principal.credentialId !== undefined
      ? sql`AND id <> ${principal.credentialId}`
      : sql``;
  const revoked = await sql`
    UPDATE sessions SET revoked_at = ${ctx.now}
    WHERE user_id = ${principal.userId} AND revoked_at IS NULL
    ${keepCurrent}
  `.execute(ctx.tx);

  ctx.record({ entityType: 'user', entityId: principal.userId, verb: 'updated' });

  return { revoked_sessions: Number(revoked.numAffectedRows ?? 0n) };
}

// ---------------------------------------------------------------- preferències

const DEFAULT_SETTINGS: UserSettings = {
  done_cleared_at: null,
  inbox_position: 'right',
  inbox_show_overdue: true,
  inbox_origin: 'all',
  collapsed_groups: [],
  hidden_calendar_ids: [],
  week_start: 'auto',
  scope_mode: null,
  show_task_time: true,
  calendar_task_suggestions: false,
  doing_auto_stop_minutes: null,
  show_reports: true,
  show_calendar_widget: true,
  show_overdue_section: true,
  quiet_hours_start: null,
  quiet_hours_end: null,
  daily_digest_at: null,
  gravatar: true,
  event_task_deleted: 'return_to_inbox',
};

/**
 * Les preferències, amb els valors per defecte si encara no n'hi ha fila.
 *
 * No es crea la fila en llegir: un usuari que no ha tocat mai res no ha de deixar
 * escriptures a la base només per haver obert el tauler.
 */
export async function getSettings(db: MigrationDb, userId: string): Promise<UserSettings> {
  const found = await sql<{
    done_cleared_at: string | null;
    inbox_position: InboxPosition;
    inbox_show_overdue: unknown;
    inbox_origin: Mailbox;
    collapsed_groups: string | null;
    hidden_calendar_ids: string | null;
    week_start: WeekStartChoice;
    scope_mode: UserScopeMode | null;
    show_task_time: unknown;
    calendar_task_suggestions: unknown;
    doing_auto_stop_minutes: number | null;
    show_reports: unknown;
    show_calendar_widget: unknown;
    show_overdue_section: unknown;
    quiet_hours_start: string | null;
    quiet_hours_end: string | null;
    daily_digest_at: string | null;
    gravatar: unknown;
    event_task_deleted: EventTaskDeleted;
  }>`SELECT done_cleared_at, inbox_position, inbox_show_overdue, inbox_origin, collapsed_groups,
            hidden_calendar_ids, week_start, scope_mode,
            show_task_time, show_reports, show_calendar_widget, show_overdue_section, quiet_hours_start, quiet_hours_end,
            daily_digest_at, gravatar, event_task_deleted, calendar_task_suggestions,
            doing_auto_stop_minutes
     FROM user_settings WHERE user_id = ${userId}`.execute(db);

  const row = found.rows[0];
  if (row === undefined) return { ...DEFAULT_SETTINGS };

  return {
    done_cleared_at: row.done_cleared_at,
    inbox_position: row.inbox_position,
    inbox_show_overdue: isTrue(row.inbox_show_overdue),
    inbox_origin: row.inbox_origin ?? 'all',
    collapsed_groups: parseGroups(row.collapsed_groups),
    hidden_calendar_ids: parseGroups(row.hidden_calendar_ids),
    week_start: row.week_start ?? 'auto',
    scope_mode: row.scope_mode ?? null,
    show_task_time: isTrue(row.show_task_time),
    calendar_task_suggestions: isTrue(row.calendar_task_suggestions),
    doing_auto_stop_minutes: row.doing_auto_stop_minutes,
    show_reports: isTrue(row.show_reports),
    show_calendar_widget: isTrue(row.show_calendar_widget),
    show_overdue_section: isTrue(row.show_overdue_section),
    quiet_hours_start: row.quiet_hours_start,
    quiet_hours_end: row.quiet_hours_end,
    daily_digest_at: row.daily_digest_at,
    gravatar: isTrue(row.gravatar),
    event_task_deleted: row.event_task_deleted,
  };
}

/** Un JSON corrupte a la columna no ha de deixar l'usuari sense tauler. */
function parseGroups(raw: string | null): string[] {
  if (raw === null || raw === '') return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export interface UpdateSettingsInput {
  done_cleared_at?: string | null | undefined;
  inbox_position?: string | undefined;
  inbox_show_overdue?: boolean | undefined;
  inbox_origin?: Mailbox | undefined;
  collapsed_groups?: string[] | undefined;
  hidden_calendar_ids?: string[] | undefined;
  week_start?: string | undefined;
  /** `null` explícit torna a «no ho ha dit»; absent no toca res. */
  scope_mode?: string | null | undefined;
  show_task_time?: boolean | undefined;
  show_reports?: boolean | undefined;
  show_calendar_widget?: boolean | undefined;
  show_overdue_section?: boolean | undefined;
  quiet_hours_start?: string | null | undefined;
  quiet_hours_end?: string | null | undefined;
  daily_digest_at?: string | null | undefined;
  gravatar?: boolean | undefined;
  event_task_deleted?: EventTaskDeleted | undefined;
}

export async function updateSettings(
  ctx: AuditContext,
  principal: Principal,
  input: UpdateSettingsInput,
): Promise<UserSettings> {
  const before = await getSettings(ctx.tx, principal.userId);

  const next: UserSettings = {
    done_cleared_at:
      input.done_cleared_at === undefined ? before.done_cleared_at : input.done_cleared_at,
    inbox_position: pickEnum(
      'inbox_position',
      input.inbox_position,
      INBOX_POSITIONS,
      before.inbox_position,
    ),
    inbox_show_overdue: input.inbox_show_overdue ?? before.inbox_show_overdue,
    inbox_origin: input.inbox_origin ?? before.inbox_origin,
    collapsed_groups: input.collapsed_groups ?? before.collapsed_groups,
    hidden_calendar_ids: input.hidden_calendar_ids ?? before.hidden_calendar_ids,
    week_start: pickEnum('week_start', input.week_start, WEEK_START_CHOICES, before.week_start),
    /**
     * **`null` és un valor i no «no el toquis».** Absent deixa el que hi havia; `null`
     * explícit torna a «no ho ha dit», que és el que fa tornar a sortir el wizard —i és
     * l'única manera de provar-lo dues vegades sense esborrar l'usuari.
     */
    scope_mode:
      input.scope_mode === undefined
        ? before.scope_mode
        : input.scope_mode === null
          ? null
          : pickEnum(
              'scope_mode',
              input.scope_mode,
              USER_SCOPE_MODES,
              before.scope_mode ?? 'multi',
            ),
    show_task_time: input.show_task_time ?? before.show_task_time,
    calendar_task_suggestions: before.calendar_task_suggestions,
    doing_auto_stop_minutes: before.doing_auto_stop_minutes,
    show_reports: input.show_reports ?? before.show_reports,
    show_calendar_widget: input.show_calendar_widget ?? before.show_calendar_widget,
    show_overdue_section: input.show_overdue_section ?? before.show_overdue_section,
    quiet_hours_start:
      input.quiet_hours_start === undefined ? before.quiet_hours_start : input.quiet_hours_start,
    quiet_hours_end:
      input.quiet_hours_end === undefined ? before.quiet_hours_end : input.quiet_hours_end,
    daily_digest_at:
      input.daily_digest_at === undefined ? before.daily_digest_at : input.daily_digest_at,
    gravatar: input.gravatar ?? before.gravatar,
    event_task_deleted: input.event_task_deleted ?? before.event_task_deleted,
  };

  if (JSON.stringify(next) === JSON.stringify(before)) {
    ctx.noChange();
    return before;
  }

  // Un UPSERT i no un INSERT-o-UPDATE en dos passos: entre els dos passos, dues pestanyes
  // que canviessin preferències alhora es trepitjarien amb una violació de clau primària.
  await sql`
    INSERT INTO user_settings (user_id, done_cleared_at, inbox_position, inbox_show_overdue,
                               inbox_origin, collapsed_groups, hidden_calendar_ids, week_start,
                               scope_mode,
                               show_task_time, show_reports, show_calendar_widget, show_overdue_section,
                               quiet_hours_start, quiet_hours_end, daily_digest_at,
                               gravatar, event_task_deleted, notify_prefs, updated_at)
    VALUES (${principal.userId}, ${next.done_cleared_at}, ${next.inbox_position},
            ${dbBool(next.inbox_show_overdue)}, ${next.inbox_origin},
            ${JSON.stringify(next.collapsed_groups)},
            ${JSON.stringify(next.hidden_calendar_ids)}, ${next.week_start}, ${next.scope_mode},
            ${dbBool(next.show_task_time)}, ${dbBool(next.show_reports)}, ${dbBool(next.show_calendar_widget)}, ${dbBool(next.show_overdue_section)},
            ${next.quiet_hours_start}, ${next.quiet_hours_end}, ${next.daily_digest_at},
            ${dbBool(next.gravatar)}, ${next.event_task_deleted}, '{}', ${ctx.now})
    ON CONFLICT (user_id) DO UPDATE SET
      event_task_deleted = excluded.event_task_deleted,
      done_cleared_at = excluded.done_cleared_at,
      inbox_position = excluded.inbox_position,
      inbox_show_overdue = excluded.inbox_show_overdue,
      inbox_origin = excluded.inbox_origin,
      collapsed_groups = excluded.collapsed_groups,
      hidden_calendar_ids = excluded.hidden_calendar_ids,
      week_start = excluded.week_start,
      scope_mode = excluded.scope_mode,
      show_task_time = excluded.show_task_time,
      show_reports = excluded.show_reports,
      show_calendar_widget = excluded.show_calendar_widget,
      show_overdue_section = excluded.show_overdue_section,
      quiet_hours_start = excluded.quiet_hours_start,
      quiet_hours_end = excluded.quiet_hours_end,
      daily_digest_at = excluded.daily_digest_at,
      gravatar = excluded.gravatar,
      updated_at = excluded.updated_at
  `.execute(ctx.tx);

  ctx.record({ entityType: 'user_settings', entityId: principal.userId, verb: 'updated' });
  return next;
}
