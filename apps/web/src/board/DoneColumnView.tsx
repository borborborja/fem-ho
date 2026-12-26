/**
 * La capçalera de la columna Fet. docs/02 §4, P2.
 *
 * Tres controls: el mini-calendari per navegar a un dia passat, el botó de netejar —que
 * **mou `done_cleared_at` i no esborra res**— i "Tot avui", que apareix **només quan hi
 * ha una neteja d'avui** i l'ignora.
 *
 * Que "Tot avui" surti sempre seria pitjor que no tenir-lo: un botó permanent que la
 * majoria de vegades no fa res ensenya a ignorar-lo.
 */

import { t } from '@fem-ho/contracts';
import { BoardDatePicker } from './BoardDatePicker.js';

export interface DoneHeaderProps {
  today: string;
  day: string;
  hasActiveClear: boolean;
  onClear: () => void;
  onShowAll: () => void;
  onPickDay: (date: string) => void;
  onBackToToday: () => void;
}

export function DoneHeader({
  today,
  day,
  hasActiveClear,
  onClear,
  onShowAll,
  onPickDay,
  onBackToToday,
}: DoneHeaderProps) {
  const button = (label: React.ReactNode, onClick: () => void, testId: string) => (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      style={{
        border: 'none',
        background: 'transparent',
        color: 'var(--ink-soft)',
        font: 'inherit',
        fontSize: 11,
        fontWeight: 600,
        cursor: 'pointer',
        padding: '2px 6px',
        borderRadius: 8,
      }}
    >
      {label}
    </button>
  );

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2, position: 'relative' }}>
      <BoardDatePicker
        testId="done-calendar"
        value={day}
        today={today}
        maxDate={today}
        onChange={onPickDay}
      />
      {/*
        Mirant un altre dia, «Netejar» i «Tot avui» no hi són: totes dues parlen d'avui, i
        un botó que no fa res on l'has clicat és pitjor que un que no hi és.
      */}
      {day !== today ? (
        button(t('board.done.backToToday'), onBackToToday, 'done-back-today')
      ) : (
        <>
          {button(t('board.done.clear'), onClear, 'done-clear')}
          {hasActiveClear ? button(t('board.done.showAllToday'), onShowAll, 'done-show-all') : null}
        </>
      )}
    </div>
  );
}
