import { useLayoutEffect, useRef, useState } from 'react';
import { getLocale, monthName, resolveWeekStart, t, weekdayNames } from '@fem-ho/contracts';
import { MonthView } from '@fem-ho/design-system/femho';
import { useSessionData } from '../app/session.js';
import { CalendarIcon } from './CalendarIcon.js';

interface BoardDatePickerProps {
  testId: string;
  today: string;
  value: string;
  maxDate?: string;
  onChange: (day: string) => void;
}

/**
 * La columna té desplaçament i retallaria un calendari absolut. El diàleg n'escapa,
 * admet Escape i torna el focus al botó quan es tanca, també a la darrera columna.
 */
export function BoardDatePicker({ testId, today, value, maxDate, onChange }: BoardDatePickerProps) {
  const button = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [month, setMonth] = useState<Date | null>(null);
  const locale = getLocale();
  const weekStart = resolveWeekStart(useSessionData().settings.week_start, locale);

  useLayoutEffect(() => {
    const sheet = dialog.current;
    const trigger = button.current;
    if (!sheet || !trigger || !month) return;
    if (!sheet.open) sheet.showModal();
    const position = () => {
      const rect = trigger.getBoundingClientRect();
      const left = rect.left + rect.width / 2 - sheet.offsetWidth / 2;
      const clamp = (desired: number, room: number) => Math.max(12, Math.min(desired, room - 12));
      sheet.style.left = `${clamp(left, window.innerWidth - sheet.offsetWidth)}px`;
      sheet.style.top = `${clamp(rect.bottom + 6, window.innerHeight - sheet.offsetHeight)}px`;
    };
    position();
    window.addEventListener('resize', position);
    return () => window.removeEventListener('resize', position);
  }, [month]);

  return (
    <>
      <button
        ref={button}
        type="button"
        className="board-date-trigger"
        data-testid={testId}
        aria-haspopup="dialog"
        aria-expanded={month !== null}
        aria-label={t('inbox.day.pick')}
        title={t('inbox.day.pick')}
        onClick={() => setMonth(new Date(`${value}T12:00:00`))}
      >
        <CalendarIcon />
      </button>
      {month !== null && (
        <dialog
          className="board-date-picker"
          ref={dialog}
          aria-label={t('inbox.day.pick')}
          onClose={() => setMonth(null)}
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
        >
          <MonthView
            year={month.getFullYear()}
            month={month.getMonth()}
            monthLabel={monthName(locale, month.getMonth())}
            weekStart={weekStart}
            weekdayLabels={{
              days: weekdayNames(locale, weekStart),
              prevLabel: t('calendar.prevMonth'),
              nextLabel: t('calendar.nextMonth'),
            }}
            today={today}
            selectedDate={value}
            maxDate={maxDate}
            onPrev={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
            onNext={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
            onSelect={(day) => {
              dialog.current?.close();
              onChange(day);
            }}
          />
        </dialog>
      )}
    </>
  );
}
