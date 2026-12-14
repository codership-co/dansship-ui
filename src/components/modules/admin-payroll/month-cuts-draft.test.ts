import { describe, expect, it } from 'vitest';

import { addCut, canAddCut, describeDraft, draftPayload, isDraftValid, suggestedDraft } from './month-cuts-draft';

const december = (draft: Array<{ endDay: string; opens: string }>) => describeDraft(2026, 12, draft);

describe('month cuts draft', () => {
  it('suggests two halves that cover the month', () => {
    const rows = december(suggestedDraft(2026, 12));

    expect(isDraftValid(rows)).toBe(true);
    expect(draftPayload(2026, 12, rows)).toEqual({
      cuts: [
        { start_date: '2026-12-01', end_date: '2026-12-15', available_from: '2026-12-16' },
        { start_date: '2026-12-16', end_date: '2026-12-31', available_from: '2027-01-01' },
      ],
    });
    expect(suggestedDraft(2028, 2)[1]).toEqual({ endDay: '29', opens: '2028-03-01' });
  });

  it('moves the start of the next cut with the end of the previous one', () => {
    const rows = december([
      { endDay: '10', opens: '2026-12-11' },
      { endDay: '31', opens: '2026-12-24' },
    ]);

    expect(rows.map(row => row.startDay)).toEqual([1, 11]);
    expect(isDraftValid(rows)).toBe(true);
  });

  it.each(['', '0', '31', '40', '1.5'])('rejects the end day "%s"', endDay => {
    const rows = december([
      { endDay, opens: '2026-12-16' },
      { endDay: '31', opens: '2026-12-24' },
    ]);

    expect(isDraftValid(rows)).toBe(false);
    expect(rows[0].endError).toEqual({ key: 'endDay', min: 1, max: 30 });
  });

  it('needs each cut to open after its first day and after the previous cut', () => {
    const rows = december([
      { endDay: '15', opens: '2026-12-01' },
      { endDay: '25', opens: '2026-12-20' },
      { endDay: '31', opens: '' },
    ]);

    expect(rows.map(row => row.opensError)).toEqual([
      { key: 'opensAfterStart', startDate: '2026-12-01' },
      null,
      { key: 'opensRequired' },
    ]);
    expect(
      december([
        { endDay: '15', opens: '2026-12-28' },
        { endDay: '31', opens: '2026-12-28' },
      ])[1].opensError,
    ).toEqual({ key: 'opensAfterPrevious', number: 1 });
  });

  it('splits the last cut until there are no days left', () => {
    const three = addCut(2026, 12, suggestedDraft(2026, 12));
    const rows = december(three);

    expect(rows.map(row => [row.startDay, Number(row.endDay)])).toEqual([
      [1, 15],
      [16, 23],
      [24, 31],
    ]);
    expect(isDraftValid(rows)).toBe(true);
    expect(canAddCut(2026, 12, rows)).toBe(true);
    expect(
      canAddCut(
        2026,
        12,
        december([
          { endDay: '30', opens: '2026-12-30' },
          { endDay: '31', opens: '2027-01-01' },
        ]),
      ),
    ).toBe(false);
  });
});
