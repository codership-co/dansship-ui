import { getDaysInMonth } from 'date-fns';

import type { MonthCuts, SaveMonthCutsPayload } from '@core/api';

/** What the admin edits: a cut starts the day after the previous one, and the last one closes the month. */
export interface CutDraft {
  endDay: string;
  opens: string;
}

export type CutDraftError =
  | { key: 'endDay'; min: number; max: number }
  | { key: 'opensRequired' }
  | { key: 'opensAfterStart'; startDate: string }
  | { key: 'opensAfterPrevious'; number: number };

export interface CutDraftRow extends CutDraft {
  number: number;
  startDay: number;
  isLast: boolean;
  /** The days are readable, so they can be shown in the title. */
  hasDays: boolean;
  endError: CutDraftError | null;
  opensError: CutDraftError | null;
}

const pad = (value: number) => String(value).padStart(2, '0');

export function monthLastDay(year: number, month: number) {
  return getDaysInMonth(new Date(year, month - 1, 1));
}

export function monthDate(year: number, month: number, day: number) {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function nextMonthStart(year: number, month: number) {
  return month === 12 ? monthDate(year + 1, 1, 1) : monthDate(year, month + 1, 1);
}

/** The usual split: two halves, each one open the day after it ends. */
export function suggestedDraft(year: number, month: number): Array<CutDraft> {
  return [
    { endDay: '15', opens: monthDate(year, month, 16) },
    { endDay: String(monthLastDay(year, month)), opens: nextMonthStart(year, month) },
  ];
}

export function draftFromCuts({ cuts }: MonthCuts): Array<CutDraft> {
  return cuts.map(cut => ({ endDay: String(Number(cut.end_date.slice(8, 10))), opens: cut.available_from }));
}

function parseDay(value: string) {
  return /^\d{1,2}$/.test(value.trim()) ? Number(value) : NaN;
}

/** The last cut always closes the month, so no day is ever left out. */
function closeMonth(draft: Array<CutDraft>, lastDay: number) {
  return draft.map((cut, index) => (index === draft.length - 1 ? { ...cut, endDay: String(lastDay) } : cut));
}

function opensErrorOf(cut: CutDraft, startDate: string | null, previous: CutDraft | undefined, number: number) {
  if (!cut.opens) return { key: 'opensRequired' } as const;

  if (startDate && cut.opens <= startDate) return { key: 'opensAfterStart', startDate } as const;

  if (previous?.opens && cut.opens <= previous.opens) return { key: 'opensAfterPrevious', number: number - 1 } as const;

  return null;
}

export function describeDraft(year: number, month: number, draft: Array<CutDraft>): Array<CutDraftRow> {
  const lastDay = monthLastDay(year, month);
  const closed = closeMonth(draft, lastDay);

  return closed.map((cut, index) => {
    const startDay = index === 0 ? 1 : parseDay(closed[index - 1].endDay) + 1;
    const endDay = parseDay(cut.endDay);
    const isLast = index === closed.length - 1;
    const startIsValid = startDay <= lastDay;
    const endIsValid = isLast || (endDay >= startDay && endDay < lastDay);

    return {
      ...cut,
      number: index + 1,
      startDay,
      isLast,
      hasDays: startIsValid && endIsValid,
      endError: startIsValid && !endIsValid ? { key: 'endDay', min: startDay, max: lastDay - 1 } : null,
      opensError: opensErrorOf(
        cut,
        startIsValid ? monthDate(year, month, startDay) : null,
        closed[index - 1],
        index + 1,
      ),
    };
  });
}

export function isDraftValid(rows: Array<CutDraftRow>) {
  return rows.length > 0 && rows.every(row => row.hasDays && !row.opensError);
}

export function canAddCut(year: number, month: number, rows: Array<CutDraftRow>) {
  const last = rows.at(-1);

  return isDraftValid(rows) && last !== undefined && last.startDay < monthLastDay(year, month);
}

/** Split the last cut in two halves. */
export function addCut(year: number, month: number, draft: Array<CutDraft>): Array<CutDraft> {
  const rows = describeDraft(year, month, draft);
  const last = rows[rows.length - 1];
  const middle = Math.floor((last.startDay + monthLastDay(year, month) - 1) / 2);

  return [
    ...draft.slice(0, -1),
    { endDay: String(middle), opens: monthDate(year, month, middle + 1) },
    { endDay: String(monthLastDay(year, month)), opens: nextMonthStart(year, month) },
  ];
}

export function draftPayload(year: number, month: number, rows: Array<CutDraftRow>): SaveMonthCutsPayload {
  return {
    cuts: rows.map(row => ({
      start_date: monthDate(year, month, row.startDay),
      end_date: monthDate(year, month, Number(row.endDay)),
      available_from: row.opens,
    })),
  };
}
