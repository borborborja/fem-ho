/**
 * L'afegida ràpida: uneix el parser compartit amb el component del design system.
 *
 * Aquí hi viu el que és de la web i no del parser: l'autocompletat, el maneig de teclat
 * i la decisió de què passa quan falta l'àmbit. El parser és a `packages/contracts`
 * perquè Kotlin l'ha de replicar; això no.
 */

import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { foldQuickAdd, parseQuickAdd, revertToken, t, type QuickAddToken } from '@fem-ho/contracts';
import { QuickAddInput } from '@fem-ho/design-system/femho';

import type { EntryContext } from './useQuickAddContext.js';

export interface QuickAddProps {
  context: EntryContext;
  /** El nom de la columna, per al marcador de posició. */
  columnLabel: string;
  /** Colors dels àmbits, per als punts del desplegable. */
  scopeColors?: Record<string, string> | undefined;
  draftStorageKey?: string | undefined;
  /**
   * Crear-la. **Si la promesa peta, el camp recupera el text**: sense això, el que has
   * escrit desapareix i sembla creat.
   */
  onCreate: (task: {
    title: string;
    scopeId: string;
    projectId: string | null;
    assigneeIds: string[];
    aiMode: 'manual' | 'assisted' | 'delegated';
    /** La tipologia escrita amb `$`, si l'àmbit en fa servir. */
    taskTypeId: string | null;
  }) => void | Promise<void>;
}

interface Suggestion {
  id: string;
  label: string;
  color?: string | undefined;
  /** El que s'insereix al camp en triar-la. */
  insert: string;
}

/**
 * Què s'està escrivint ara mateix, si és un sigil obert.
 *
 * Es mira **el final del text** i no tot el contingut: l'autocompletat ha de sortir
 * mentre s'escriu el sigil, i desaparèixer quan ja s'ha completat amb un espai.
 */
function openSigil(text: string): { sigil: '#' | '@' | '$'; query: string; start: number } | null {
  const match = /([#@$])([^#@$]*)$/.exec(text);
  if (match === null || (match.index > 0 && !/\s/.test(text.charAt(match.index - 1)))) return null;
  const query = match[2] ?? '';
  // Un espai després del sigil vol dir que ja s'ha acabat d'escriure el nom, tret que
  // el nom mateix en tingui —"Client Salt"— i llavors encara hi pot haver coincidència.
  return { sigil: match[1] as '#' | '@' | '$', query, start: match.index };
}

function loadDraft(key: string | undefined): string {
  try {
    return key === undefined ? '' : (localStorage.getItem(key) ?? '');
  } catch {
    return '';
  }
}

function storeDraft(key: string | undefined, text: string): void {
  if (key === undefined) return;
  try {
    if (text === '') localStorage.removeItem(key);
    else localStorage.setItem(key, text);
  } catch {
    // Si el navegador bloqueja l'emmagatzematge, el camp continua funcionant en memòria.
  }
}

export function QuickAdd({
  context,
  columnLabel,
  scopeColors = {},
  draftStorageKey,
  onCreate,
}: QuickAddProps) {
  const [text, setText] = useState(() => loadDraft(draftStorageKey));
  const [pickedScope, setPickedScope] = useState<string | null>(null);
  const revision = useRef(0);
  const edit = (next: string): void => {
    revision.current += 1;
    setPickedScope(null);
    storeDraft(draftStorageKey, next);
    setText(next);
  };
  const [active, setActive] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  /** L'última creació no ha arribat al servidor i el text ha tornat al camp. */
  const [fallada, setFallada] = useState(false);
  /**
   * Escape tanca el desplegable **sense tocar el text**. Abans hi afegia un espai per
   * tancar-lo, i era un error: canviar el que l'usuari ha escrit per tancar un menú és
   * exactament el que un camp d'afegida ràpida no ha de fer mai.
   */
  const [dismissed, setDismissed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // El triador d'àmbit també ha de resoldre una tipologia amb el mateix nom a dos llocs.
  const parseFor = (id: string) => parseQuickAdd(text, { ...context, activeScopeIds: [id] });
  const parsed = useMemo(() => {
    const selected = pickedScope && context.scopes.some(({ id }) => id === pickedScope);
    return parseQuickAdd(text, selected ? { ...context, activeScopeIds: [pickedScope] } : context);
  }, [text, context, pickedScope]);

  const suggestions = useMemo<Suggestion[]>(() => {
    if (dismissed) return [];
    const open = openSigil(text);
    if (open === null) return [];

    // El parser no inclou l'espai final que insereix l'autocompletat. Un sigil
    // resolt seguit només d'espais també ha de deixar passar Enter per crear.
    const resolved = parsed.tokens.some(
      (token) => token.start >= open.start && text.slice(token.end).trim() === '',
    );
    if (resolved) return [];

    const query = foldQuickAdd(open.query.trim());
    const matches = (item: Suggestion) => !query || foldQuickAdd(item.label).includes(query);

    if (open.sigil === '#') {
      const scopes = context.scopes.map((scope) => ({
        id: scope.id,
        label: scope.name,
        color: scopeColors[scope.id],
        insert: `#${scope.name} `,
      }));
      // Els projectes surten com a `#Àmbit/Projecte`, que és com s'escriuen.
      const projects = context.scopes.flatMap((scope) =>
        scope.projects.map((project) => ({
          id: project.id,
          label: `${scope.name}/${project.name}`,
          color: scopeColors[scope.id],
          insert: `#${scope.name}/${project.name} `,
        })),
      );
      return [...scopes, ...projects].filter(matches);
    }

    if (open.sigil === '$') {
      const byName = new Map<string, Suggestion>();
      for (const type of context.taskTypes ?? []) {
        if (parsed.scopeId && type.scopeId !== parsed.scopeId) continue;
        const key = foldQuickAdd(type.name);
        if (!byName.has(key)) {
          byName.set(key, { id: type.id, label: type.name, insert: `$${type.name} ` });
        }
      }
      return [...byName.values()].filter(matches);
    }

    return context.people
      .map((person) => ({ id: person.id, label: person.name, insert: `@${person.name} ` }))
      .filter(matches);
  }, [text, context, scopeColors, dismissed, parsed.tokens, parsed.scopeId]);

  const pick = (suggestion: Suggestion): void => {
    const open = openSigil(text);
    if (open === null) return;
    edit(text.slice(0, open.start) + suggestion.insert);
    setActive(0);
    setDismissed(false);
    inputRef.current?.focus();
  };

  // Un canvi de dades pot escurçar la llista sense que s'hagi escrit cap tecla.
  const activeIndex = active < suggestions.length ? active : 0;

  /** Torna `true` si la tecla és de l'autocompletat i no del camp. */
  const handleSuggestionKey = (event: KeyboardEvent<HTMLInputElement>): boolean => {
    if (suggestions.length === 0) return false;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((activeIndex + 1) % suggestions.length);
      return true;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((activeIndex - 1 + suggestions.length) % suggestions.length);
      return true;
    }
    if (event.key === 'Enter' || event.key === 'Tab') {
      const chosen = suggestions[activeIndex];
      if (chosen !== undefined) {
        event.preventDefault();
        pick(chosen);
        return true;
      }
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      setDismissed(true);
      return true;
    }
    return false;
  };

  /**
   * Crea i deixa el camp llest per a la següent.
   *
   * **El camp es buida de seguida i es torna a omplir si la crida falla.** Buidar-lo
   * abans de saber-ho és el que fa que encadenar tasques sigui instantani (docs/02 §4);
   * el que no pot passar és que si no hi ha xarxa —o el servidor diu que no— el text
   * s'esfumi i sembli que s'ha creat. Passava: sense connexió escrivies una tasca,
   * premies Enter, el camp es buidava, la tasca no era enlloc i **el que havies escrit
   * ja no existia**.
   */
  const crear = (scopeId: string, typeId?: string): void => {
    const value = scopeId === parsed.scopeId ? parsed : parseFor(scopeId);
    if (!value.title || (value.error === 'task-type-required' && !typeId)) {
      setPickedScope(scopeId);
      setSubmitted(true);
      inputRef.current?.focus();
      return;
    }
    const escrit = text;
    const submitting = revision.current;
    const resultat = onCreate({
      title: value.title,
      scopeId,
      projectId: value.projectId,
      assigneeIds: value.assigneeIds,
      aiMode: value.aiMode,
      taskTypeId: typeId ?? value.taskTypeId,
    });

    // El camp es buida i MANTÉ EL FOCUS, per poder-ne encadenar (docs/02 §4).
    setText('');
    setPickedScope(null);
    setSubmitted(false);
    setFallada(false);
    inputRef.current?.focus();

    // L'esborrany en disc espera la resposta o que la cua hagi acabat d'escriure'l.
    void Promise.resolve(resultat).then(
      () => {
        if (revision.current === submitting && loadDraft(draftStorageKey) === escrit)
          storeDraft(draftStorageKey, '');
      },
      (error: unknown) => {
        const needsType = context.recoverType?.(error) === true;
        // Un gest de captura tardà no pot trepitjar el text que ja s'està escrivint.
        if (revision.current !== submitting) return;
        setText(escrit);
        setPickedScope(scopeId);
        setSubmitted(needsType);
        setFallada(!needsType);
      },
    );
  };

  const submit = (): void => {
    setSubmitted(true);
    // "Si hi ha més d'un àmbit actiu i no s'ha escrit #, NO ES CREA RES" (docs/02 §4).
    if (parsed.error !== null || parsed.scopeId === null) return;
    crear(parsed.scopeId);
  };

  // El tauler general demana un àmbit explícit fins i tot si només n'hi ha un.
  const candidates =
    context.activeScopeIds.length === 0
      ? context.scopes
      : context.scopes.filter((scope) => context.activeScopeIds.includes(scope.id));
  const missingType = submitted && parsed.error === 'task-type-required';
  const types = missingType
    ? (context.taskTypes ?? []).filter((item) => item.scopeId === parsed.scopeId)
    : [];
  const errorMessage = fallada
    ? // No ha arribat al servidor: el text ha tornat i cal dir per què hi ha tornat.
      t('board.quickAdd.failed')
    : submitted && !parsed.title
      ? t('task.titleRequired')
      : missingType
        ? t(
            types.length > 0
              ? 'error.task-type-required'
              : context.loadingTypes
                ? 'state.loading'
                : 'task.typeUnavailable',
          )
        : submitted && parsed.error === 'scope-required'
          ? candidates[0]
            ? t('board.quickAdd.scopeRequired', { scope: candidates[0].name })
            : t('error.scope-required')
          : undefined;

  const chips = parsed.tokens.map((token: QuickAddToken) => ({
    kind: token.kind,
    start: token.start,
    end: token.end,
    label: token.kind === 'aiMode' ? t(`ai.mode.${token.id}`) : token.label,
    revertLabel: t('board.quickAdd.revert', { label: token.label }),
  }));

  /**
   * El text del camp **anuncia només el que serveix per a alguna cosa**.
   *
   * Deia sempre `#Àmbit @Persona`. A una casa amb un sol àmbit i sense ningú més, cap dels
   * dos sigils fa res: `#` no cal —s'agafa l'únic àmbit— i `@` no té a qui assignar. A sobre
   * el text no cabia i es tallava a mitja paraula, que és el que et fa pensar que una cosa
   * està trencada abans d'haver-la fet servir.
   *
   * Amb dos àmbits actius sí que cal dir-ne un, i llavors el sigil és la manera ràpida.
   */
  const placeholder =
    context.activeScopeIds.length !== 1
      ? t('board.quickAdd.placeholder.scope', { column: columnLabel })
      : context.people.length > 1
        ? t('board.quickAdd.placeholder.person', { column: columnLabel })
        : t('board.quickAdd.placeholder.plain', { column: columnLabel });

  /**
   * Els àmbits per triar, quan la regla diu que en falta un.
   *
   * **Abans això era només una frase vermella** —«Indica l'àmbit amb #Personal, #Feina,
   * #Família»— i la persona havia de tornar al camp, escriure una coixinet i encertar el
   * nom. La regla del brief (línia 19) segueix igual: amb més d'un àmbit actiu **no es crea
   * res** sense dir-ne un. El que canvia és que dir-lo costa un clic i no una relectura.
   */
  const perTriar =
    // **Només quan el que falta és l'àmbit.** Si el que ha passat és que la crida ha
    // fallat, oferir els àmbits diria que has triat malament quan el que passa és que no
    // hi ha xarxa.
    submitted && parsed.title && parsed.error === 'scope-required' ? candidates : [];

  return (
    <div style={{ display: 'grid', gap: 6, minWidth: 0 }}>
      <QuickAddInput
        inputRef={inputRef}
        value={text}
        onChange={(next) => {
          edit(next);
          setFallada(false);
          setActive(0);
          // Tornar a escriure reobre el desplegable: el descart val per a aquell moment,
          // no per a la resta de la sessió.
          setDismissed(false);
          // L'error desapareix en tornar a escriure: no s'ha de quedar clavat.
          if (submitted) setSubmitted(false);
        }}
        onSubmit={submit}
        placeholder={placeholder}
        tokens={chips}
        onRevertToken={(chip) => {
          const token = parsed.tokens.find(
            (candidate) => candidate.start === chip.start && candidate.kind === chip.kind,
          );
          if (token !== undefined) edit(revertToken(text, token));
          inputRef.current?.focus();
        }}
        error={errorMessage}
        suggestions={suggestions}
        activeSuggestion={activeIndex}
        onSuggestionKeyDown={handleSuggestionKey}
        onSuggestionPick={(suggestion) => pick(suggestion as Suggestion)}
      />

      {types.length > 0 && (
        <div data-testid="quick-add-types" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {types.map((type) => (
            <button
              type="button"
              className="plou-btn plou-btn-ghost"
              key={type.id}
              onClick={() => crear(type.scopeId, type.id)}
            >
              {type.name}
            </button>
          ))}
        </div>
      )}
      {perTriar.length === 0 ? null : (
        <div
          data-testid="quick-add-scope-picker"
          style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}
        >
          {perTriar.map((scope) => (
            <button
              key={scope.id}
              type="button"
              data-testid={`quick-add-scope-${scope.id}`}
              onClick={() => crear(scope.id)}
              className="plou-btn plou-btn-ghost"
              style={{
                fontSize: 11,
                fontWeight: 700,
                padding: '3px 10px',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: scopeColors[scope.id] ?? 'var(--ink-faint)',
                }}
              />
              {scope.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
