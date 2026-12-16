import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BirthdayReport } from './birthday-report';

import { DansshipAPI, type BirthdayReport as BirthdayReportData } from '@core/api';
import '@core/i18n';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const report: BirthdayReportData = {
  period_start: '2026-12-14',
  period_end: '2026-12-20',
  items: [
    {
      user_id: 'u1',
      full_name: 'Mariana López',
      birth_day: 15,
      birth_month: 12,
      celebration_date: '2026-12-15',
      is_today: true,
      tags: ['community'],
      email: 'mariana@example.com',
      phone: '+57 3005550151',
      guardian_name: null,
    },
    {
      user_id: 'u2',
      full_name: 'Sara Gómez',
      birth_day: 17,
      birth_month: 12,
      celebration_date: '2026-12-17',
      is_today: false,
      tags: ['minor'],
      email: 'paula@example.com',
      phone: '+57 3005550117',
      guardian_name: 'Paula Gómez',
    },
  ],
};

function renderReport() {
  return render(
    <MemoryRouter>
      <BirthdayReport />
    </MemoryRouter>,
  );
}

describe('BirthdayReport', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('loads this week for Comunidad Dansship and shows day, tags, contact and the cake for today', async () => {
    const getBirthdays = vi
      .spyOn(DansshipAPI.reportsAdmin, 'getBirthdays')
      .mockResolvedValue({ ok: true, data: report, error: null } as never);

    renderReport();

    expect(await screen.findByText('Mariana López')).toBeInTheDocument();
    expect(getBirthdays).toHaveBeenCalledWith(expect.objectContaining({ period: 'week', group: 'community' }));
    expect(screen.getByText('14 dic – 20 dic · 2 cumpleaños')).toBeInTheDocument();
    expect(screen.getByText('Menor')).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: 'Cumple años hoy' })).toHaveLength(1);
    expect(screen.getByText('Acudiente: Paula Gómez')).toBeInTheDocument();
    expect(screen.getByText('paula@example.com · +57 3005550117')).toBeInTheDocument();
    expect(screen.queryByText(/2026/)).not.toBeInTheDocument();
  });

  it('shows the empty state', async () => {
    vi.spyOn(DansshipAPI.reportsAdmin, 'getBirthdays').mockResolvedValue({
      ok: true,
      data: { ...report, items: [] },
      error: null,
    } as never);

    renderReport();

    expect(await screen.findByText('No hay cumpleaños en este período.')).toBeInTheDocument();
  });

  it('exports the CSV with the filters on screen', async () => {
    vi.spyOn(DansshipAPI.reportsAdmin, 'getBirthdays').mockResolvedValue({
      ok: true,
      data: report,
      error: null,
    } as never);
    const exportCsv = vi.spyOn(DansshipAPI.reportsAdmin, 'exportBirthdaysCsv').mockResolvedValue(undefined);

    renderReport();
    await screen.findByText('Mariana López');
    fireEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }));

    await waitFor(() =>
      expect(exportCsv).toHaveBeenCalledWith(expect.objectContaining({ period: 'week', group: 'community' })),
    );
  });
});
