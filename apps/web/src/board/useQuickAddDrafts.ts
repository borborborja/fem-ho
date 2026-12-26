import { useRef, useState } from 'react';

interface Draft {
  text: string;
  scopeId: string | null;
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

function loadWaiting(key: string | undefined): Draft[] {
  try {
    const drafts: unknown = JSON.parse(loadDraft(key) || '[]');
    return Array.isArray(drafts)
      ? drafts.filter(
          (item: unknown): item is Draft =>
            typeof item === 'object' &&
            item !== null &&
            'text' in item &&
            typeof item.text === 'string' &&
            'scopeId' in item &&
            (typeof item.scopeId === 'string' || item.scopeId === null),
        )
      : [];
  } catch {
    return [];
  }
}

/** La columna pot rebre el rebuig d'una tasca quan ja escrivim la següent.
 * L'entrada actual i els textos pendents de recuperar tenen claus diferents,
 * totes dues de l'usuari i de la columna. Cap recuperació no envia res. */
export function useQuickAddDrafts(key: string | undefined) {
  const waitingKey = key ? `${key}:waiting` : undefined;
  const [text, setText] = useState(() => loadDraft(key));
  const [pickedScope, setPickedScope] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(() => loadWaiting(waitingKey));
  const pending = useRef(waiting);
  const revision = useRef(0);

  const updateWaiting = (drafts: Draft[]) => {
    pending.current = drafts;
    storeDraft(waitingKey, drafts.length ? JSON.stringify(drafts) : '');
    setWaiting(drafts);
  };

  const edit = (next: string, scope: string | null = null) => {
    revision.current += 1;
    setPickedScope(scope);
    storeDraft(key, next);
    setText(next);
  };

  const sendDraft = (scopeId: string) => {
    const submitting = revision.current;
    setText('');
    setPickedScope(null);
    return {
      saved: () => {
        if (revision.current === submitting && loadDraft(key) === text) storeDraft(key, '');
      },
      restore: () => {
        if (revision.current !== submitting) {
          updateWaiting([...pending.current, { text, scopeId }]);
          return false;
        }
        setPickedScope(scopeId);
        setText(text);
        return true;
      },
    };
  };

  const recover = (index: number) => {
    const draft = pending.current[index];
    if (!draft) return;
    const rest = pending.current.filter((_, offset) => offset !== index);
    if (text) rest.push({ text, scopeId: pickedScope });
    updateWaiting(rest);
    edit(draft.text, draft.scopeId);
  };

  return { text, pickedScope, setPickedScope, edit, sendDraft, waiting, recover };
}
