import { afterEach, describe, expect, it, vi } from 'vitest';

import { ReportsAdminAPI } from './reports.admin.api';

vi.mock('../common/download-csv', () => ({ downloadCsvFile: vi.fn().mockResolvedValue(undefined) }));

function apiWithSpy() {
  const callNoError = vi.fn().mockResolvedValue({ ok: true, data: {} });

  return { api: new ReportsAdminAPI({ callNoError } as never), callNoError };
}

describe('ReportsAdminAPI birthdays', () => {
  afterEach(() => vi.clearAllMocks());

  it('sends the month only for the month period', async () => {
    const { api, callNoError } = apiWithSpy();

    await api.getBirthdays({ period: 'month', group: 'all', month: 2 });
    await api.getBirthdays({ period: 'week', group: 'community', month: 2 });

    expect(callNoError.mock.calls[0][0]).toMatchObject({
      path: '/admin/reports/birthdays',
      method: 'GET',
      params: { period: 'month', group: 'all', month: '2' },
    });
    expect(callNoError.mock.calls[1][0].params).toEqual({ period: 'week', group: 'community', month: undefined });
  });

  it('downloads the CSV with the same filters', async () => {
    const { downloadCsvFile } = await import('../common/download-csv');
    const { api } = apiWithSpy();

    await api.exportBirthdaysCsv({ period: 'next_week', group: 'instructors' });

    expect(downloadCsvFile).toHaveBeenCalledWith('/admin/reports/birthdays.csv', 'cumpleanos.csv', {
      period: 'next_week',
      group: 'instructors',
      month: undefined,
    });
  });
});
