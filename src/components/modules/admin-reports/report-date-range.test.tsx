import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { ReportDateRange } from './report-date-range';

import '@core/i18n';

it('shows the same calendar days that were chosen', () => {
  const range = { start: '2026-12-02', end: '2027-01-01' };
  render(<ReportDateRange dateRange={range} appliedDateRange={range} onDateRangeChange={vi.fn()} onApply={vi.fn()} />);

  expect(screen.getByText('dic 2, 2026 — ene 1, 2027')).toBeInTheDocument();
});
