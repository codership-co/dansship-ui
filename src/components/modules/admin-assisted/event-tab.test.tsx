import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EventTab } from './event-tab';

import { DansshipAPI } from '@core/api';
import '@core/i18n';

vi.mock('@contexts', async importOriginal => ({
  ...(await importOriginal<typeof import('@contexts')>()),
  useOrPermissions: () => true,
}));

vi.mock('./person-gate', () => ({
  PersonGate: ({ children }: { children: (person: unknown) => unknown }) =>
    children({ id: 'user-1', full_name: 'Ana Gómez', email: 'ana@example.com' }),
}));

vi.mock('./event-enrollment-form', () => ({
  EventEnrollmentForm: () => <p>enrollment form</p>,
}));

const ok = <T,>(data: T) => ({ ok: true, data, status: 200, error: null }) as never;

function listed(type: string) {
  return ok([{ id: 'event-1', name: 'Clausura', kind: 'event', phase: 'published', type, starts_at: null }]);
}

/** The event comes preselected in the URL, before the list says which kind of event it is. */
function renderPreselected() {
  let resolveList: (value: never) => void = () => undefined;

  vi.spyOn(DansshipAPI.eventosAdmin, 'list').mockReturnValue(
    new Promise(resolve => {
      resolveList = resolve;
    }) as never,
  );
  render(
    <MemoryRouter initialEntries={['/admin/assisted?tab=event&event=event-1']}>
      <EventTab />
    </MemoryRouter>,
  );

  return (value: never) => act(async () => resolveList(value));
}

describe('EventTab with a preselected event', () => {
  beforeEach(() => {
    vi.spyOn(DansshipAPI.eventosAdmin, 'quoteInstallments').mockResolvedValue(
      ok({ payment_options: [], default_sequences: [], lines: [] }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('never quotes installments for an event configured by participant types', async () => {
    const resolveList = renderPreselected();
    expect(DansshipAPI.eventosAdmin.quoteInstallments).not.toHaveBeenCalled();

    await resolveList(listed('configured'));

    expect(await screen.findByText('enrollment form')).toBeInTheDocument();
    expect(DansshipAPI.eventosAdmin.quoteInstallments).not.toHaveBeenCalled();
  });

  it('quotes a legacy event once the list has loaded', async () => {
    const resolveList = renderPreselected();
    await resolveList(listed('recital'));

    await waitFor(() => expect(DansshipAPI.eventosAdmin.quoteInstallments).toHaveBeenCalledWith('event-1', 'user-1'));
  });
});
