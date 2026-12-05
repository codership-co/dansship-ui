import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';

import { MySignupSummary } from './my-signup-summary';
import { mySignup } from './participation.fixtures';

import '@core/i18n';

function renderSummary(overrides: Partial<typeof mySignup> = {}) {
  return render(
    <MemoryRouter>
      <MySignupSummary signup={{ ...mySignup, ...overrides }} />
    </MemoryRouter>,
  );
}

describe('MySignupSummary', () => {
  afterEach(cleanup);

  it('lets her edit while in review and before the type deadline', () => {
    renderSummary();

    expect(screen.getByText('En revisión')).toBeVisible();
    // The type's edit deadline, not the close date (ADR-064 addendum 2026-11-26).
    expect(screen.getByText(/Puedes cambiar tus datos hasta el viernes, 11 de diciembre, 11:59/)).toBeVisible();
    expect(screen.getByText('https://youtu.be/x · Desde 0:08')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Editar inscripción' })).toBeEnabled();
  });

  it('disables editing after the type deadline', () => {
    renderSummary({ editable: false, edits_close_at: '2026-11-01T04:59:59Z' });

    expect(screen.getByText(/El plazo para cambiar tus datos terminó el sábado, 31 de octubre/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Editar inscripción' })).toBeDisabled();
  });

  it('never says the deadline passed while it is still ahead', () => {
    renderSummary({ editable: false, edits_close_at: '2099-12-12T04:59:59Z' });

    expect(screen.queryByText(/El plazo para cambiar tus datos terminó/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Editar inscripción' })).toBeDisabled();
  });

  it('lists her acts with the status of each, and keeps editing open to add one', () => {
    renderSummary({
      status: 'not_approved',
      editable: true,
      allows_multiple_acts: true,
      acts: [
        {
          id: 'act-1',
          number: 1,
          title: 'Raíces',
          status: 'not_approved',
          answers: [{ key: 'act_name', label: 'Nombre de la presentación', kind: 'short_text', value: 'Raíces' }],
          raw_answers: { act_name: 'Raíces' },
          editable: false,
          removable: false,
        },
      ],
    });

    expect(screen.getByText('Tus números · 1')).toBeVisible();
    expect(screen.getByText('Número 1 · Raíces')).toBeVisible();
    expect(screen.getByText('No aprobado')).toBeVisible();
    expect(screen.getByText(/No se cambia ni se vuelve a enviar/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Editar inscripción o agregar números' })).toBeEnabled();
  });

  it('shows "No aprobada" without any edit button', () => {
    renderSummary({ status: 'not_approved', editable: false });

    expect(screen.getByText('No aprobada')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Editar inscripción' })).toBeNull();
  });
});
