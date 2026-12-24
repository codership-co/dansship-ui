import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EmailPreferencesSection } from './email-preferences-section';

import { DansshipAPI } from '@core/api';
import '@core/i18n';

const SCHEDULE = 'schedule_published';
const SWITCH = { name: 'Recibir el correo de horario nuevo' };
const answer = (ok: boolean, data?: unknown) => ({ ok, data }) as never;

const getPreferences = vi.spyOn(DansshipAPI.notifications, 'getMyPreferences');
const updatePreference = vi.spyOn(DansshipAPI.notifications, 'updateMyPreference');
const toastSuccess = vi.spyOn(toast, 'success');
const toastError = vi.spyOn(toast, 'error');
const scrollIntoView = vi.fn();

function renderAt(path = '/profile') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <EmailPreferencesSection />
    </MemoryRouter>,
  );
}

describe('EmailPreferencesSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = scrollIntoView;
    getPreferences.mockResolvedValue(answer(true, [{ type: SCHEDULE, enabled: true }]));
  });

  afterEach(cleanup);

  it('saves on tap, blocked while saving, and confirms', async () => {
    let finish: (value: never) => void = () => undefined;
    updatePreference.mockReturnValue(
      new Promise(resolve => {
        finish = resolve;
      }),
    );
    renderAt();

    const toggle = await screen.findByRole('switch', SWITCH);
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);

    expect(updatePreference).toHaveBeenCalledWith({ type: SCHEDULE, enabled: false });
    expect(toggle).not.toBeChecked();
    expect(toggle).toBeDisabled();

    finish(answer(true, { type: SCHEDULE, enabled: false }));
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).not.toBeChecked();
    expect(toastSuccess).toHaveBeenCalledWith('Listo, ya no recibirás este correo.');
  });

  it('confirms turning it on with its own message', async () => {
    getPreferences.mockResolvedValue(answer(true, [{ type: SCHEDULE, enabled: false }]));
    updatePreference.mockResolvedValue(answer(true));
    renderAt();

    fireEvent.click(await screen.findByRole('switch', SWITCH));

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Listo, te escribiremos cuando haya horario nuevo.'));
  });

  it.each([
    ['the API refuses it', () => updatePreference.mockResolvedValue(answer(false))],
    ['there is no connection', () => updatePreference.mockRejectedValue(new Error('network'))],
  ])('goes back to the previous choice when %s', async (_case, fail) => {
    fail();
    renderAt();

    const toggle = await screen.findByRole('switch', SWITCH);
    fireEvent.click(toggle);

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('No pudimos guardar el cambio. Intenta de nuevo.'));
    expect(toggle).toBeChecked();
    expect(toggle).toBeEnabled();
  });

  it('does not show the error while the list loads', async () => {
    renderAt();

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await screen.findByRole('switch', SWITCH);
  });

  it.each([
    ['the API fails', () => getPreferences.mockResolvedValueOnce(answer(false))],
    ['there is no connection', () => getPreferences.mockRejectedValueOnce(new Error('network'))],
  ])('offers a retry when %s on load', async (_case, fail) => {
    fail();
    renderAt();

    expect(await screen.findByText('No pudimos cargar tus correos.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('switch', SWITCH)).toBeChecked();
  });

  it('skips a notice it has no copy for', async () => {
    getPreferences.mockResolvedValue(
      answer(true, [
        { type: 'future_notice', enabled: true },
        { type: SCHEDULE, enabled: true },
      ]),
    );
    renderAt();

    await screen.findByRole('switch', SWITCH);
    expect(screen.getAllByRole('switch')).toHaveLength(1);
  });

  it('opens on this section only when the email link asks for it', async () => {
    const { unmount } = renderAt();
    await screen.findByRole('switch', SWITCH);
    expect(scrollIntoView).not.toHaveBeenCalled();
    unmount();

    renderAt('/profile?section=emails');
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
  });
});
