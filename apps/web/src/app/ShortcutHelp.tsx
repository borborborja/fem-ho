import { t } from '@fem-ho/contracts';

export function ShortcutHelp({ single }: { single: boolean }) {
  const keys = [
    ['C', t('shortcuts.quickAdd')],
    ['T', t('shortcuts.tasks')],
    ['K', t('shortcuts.calendar')],
    ['1–9', t(single ? 'shortcuts.scopeSelect' : 'shortcuts.scopeN')],
    ['G D', t('shortcuts.dashboard')],
    ['G S', t('shortcuts.settings')],
    ['/', t('shortcuts.search')],
    ['Ctrl/⌘ K', t('shortcuts.palette')],
    ['Esc', t('shortcuts.close')],
    ['?', t('shortcuts.help')],
  ] as const;
  return (
    <span className="femho-shortcuts" data-testid="shortcut-help">
      <strong>{t('shortcuts.title')}</strong>
      {keys.map(([key, label]) => (
        <span key={key}>
          <kbd>{key}</kbd>
          {label}
        </span>
      ))}
    </span>
  );
}
