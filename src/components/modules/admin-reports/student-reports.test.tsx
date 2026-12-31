import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { StudentReports } from './student-reports';

import { DansshipAPI } from '@core/api';
import '@core/i18n';

const student = (id: string, uses_app: boolean | null) => ({
  user_id: id,
  full_name: id,
  email: `${id}@example.com`,
  phone: '',
  plan: 'Plan',
  uses_app,
});

describe('StudentReports, active students', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('says who uses the app and leaves the minors out of the count', async () => {
    const api = DansshipAPI.reportsAdmin;
    const empty = { data: undefined } as never;

    vi.spyOn(api, 'getActiveStudents').mockResolvedValue(empty);
    vi.spyOn(api, 'getAcquisition').mockResolvedValue(empty);
    vi.spyOn(api, 'getRenewalChurn').mockResolvedValue(empty);
    vi.spyOn(api, 'getTrialConversion').mockResolvedValue(empty);
    vi.spyOn(api, 'getTrialStudentsWithoutPlan').mockResolvedValue(empty);
    vi.spyOn(api, 'getPendingDuoAssignments').mockResolvedValue(empty);
    vi.spyOn(api, 'getSubscriptionUsage').mockResolvedValue(empty);
    vi.spyOn(api, 'getActiveStudentsList').mockResolvedValue({
      data: { items: [student('ada', true), student('eva', false), student('nina', null)] },
    } as never);

    render(
      <MemoryRouter>
        <StudentReports />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Usan la app: 1 de 2')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Sí' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'No' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '-' })).toBeInTheDocument();
  });
});
