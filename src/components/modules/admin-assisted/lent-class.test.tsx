import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BookingConfirmDialog } from './booking-confirm-dialog';

import { DansshipAPI, type LentClassPreview, type PersonSearchResult, type PublishedClass } from '@core/api';
import '@core/i18n';
import { PERMISSION } from '@core/permissions';

let granted: Array<PERMISSION> = [];

vi.mock('@contexts', () => ({
  useOrPermissions: (permissions: Array<PERMISSION>) => permissions.some(permission => granted.includes(permission)),
}));

const person = {
  id: 'daughter',
  full_name: 'Laura Beltrán',
} as PersonSearchResult;
const mother = {
  id: 'mother',
  full_name: 'Ana Beltrán',
  email: 'ana@correo.com',
} as PersonSearchResult;
const scheduledClass = {
  id: 'class-1',
  start_time: '2026-12-20T16:00:00Z',
  end_time: '2026-12-20T17:00:00Z',
  two_for_one_eligible: true,
  class_definition: { name: 'Jazz' },
} as PublishedClass;
const ok = (data: unknown) => ({ ok: true, data }) as never;

const preview = (extra: Partial<LentClassPreview> = {}) =>
  vi.spyOn(DansshipAPI.assistedAdmin, 'previewLentClass').mockResolvedValue(
    ok({
      can_lend: true,
      plan_name: 'Libre x8',
      remaining_classes: 3,
      attendee_has_own_plan: false,
      attendee_has_first_free_class: false,
      ...extra,
    }),
  );

const renderDialog = (attendee = person) =>
  render(
    <MemoryRouter>
      <BookingConfirmDialog
        person={attendee}
        scheduledClass={scheduledClass}
        isHeld={false}
        onOpenChange={() => undefined}
        onDone={() => undefined}
      />
    </MemoryRouter>,
  );

async function chooseLender(name = mother.full_name) {
  fireEvent.click(screen.getByLabelText('Usar el plan de otra persona'));
  const search = screen.getByLabelText('¿De quién es el plan?');
  fireEvent.focus(search);
  fireEvent.change(search, { target: { value: name } });
  fireEvent.click(await screen.findByText(name));
}

describe('Lent class in BookingConfirmDialog', () => {
  beforeEach(() => {
    granted = [PERMISSION.CLASS_LEND, PERMISSION.CLASS_GIFT];
    vi.spyOn(DansshipAPI.assistedAdmin, 'searchPeople').mockResolvedValue(ok([mother, person]));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('books with the plan of the chosen person, and only with a reason', async () => {
    preview();
    const book = vi.spyOn(DansshipAPI.assistedAdmin, 'book').mockResolvedValue(ok({ booking_id: 'booking-1' }));
    renderDialog();

    await chooseLender();

    expect(await screen.findByText('Se usará el plan Libre x8. Le quedan 3 clases.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reservar' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Motivo (obligatorio)'), {
      target: { value: 'Lo pidió su mamá' },
    });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Reservar' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Reservar' }));

    await waitFor(() =>
      expect(book).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'daughter',
          lender_user_id: 'mother',
          gift: false,
          companion: undefined,
        }),
      ),
    );
  });

  it('warns about the own plan and the first free class without blocking', async () => {
    preview({
      remaining_classes: 1,
      attendee_has_own_plan: true,
      attendee_has_first_free_class: true,
    });
    renderDialog();

    await chooseLender();

    expect(await screen.findByText('Se usará el plan Libre x8. Le queda 1 clase.')).toBeInTheDocument();
    expect(screen.getByText(/también tiene un plan propio/)).toBeInTheDocument();
    expect(screen.getByText(/todavía tiene su primera clase gratis/)).toBeInTheDocument();
  });

  it('does not let confirm when the plan cannot lend', async () => {
    preview({ can_lend: false, plan_name: null, remaining_classes: null });
    renderDialog();

    await chooseLender();
    fireEvent.change(screen.getByLabelText('Motivo (obligatorio)'), {
      target: { value: 'x' },
    });

    expect(await screen.findByText(/No tiene un plan que pueda prestar/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reservar' })).toBeDisabled();
  });

  it('rejects the same person as the owner of the plan', async () => {
    const spy = preview();
    renderDialog();

    await chooseLender(person.full_name);

    expect(await screen.findByText('Elige a una persona distinta de quien asiste.')).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it('excludes the courtesy and the 2x1 companion', () => {
    renderDialog();

    fireEvent.click(screen.getByLabelText('Regalar la clase (cortesía)'));
    fireEvent.click(screen.getByLabelText('Usar el plan de otra persona'));

    expect(screen.getByLabelText('Regalar la clase (cortesía)')).not.toBeChecked();
    expect(screen.queryByLabelText('Va con acompañante')).not.toBeInTheDocument();
  });

  it('is hidden without the permission and for a managed minor', () => {
    renderDialog({ ...person, is_managed: true });
    expect(screen.queryByLabelText('Usar el plan de otra persona')).not.toBeInTheDocument();
    cleanup();

    granted = [PERMISSION.CLASS_GIFT];
    renderDialog();
    expect(screen.queryByLabelText('Usar el plan de otra persona')).not.toBeInTheDocument();
  });
});
