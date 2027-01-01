import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { peopleBelow, requestableVersions, weekdayAndDay } from './app-update.helpers';
import { AppVersionCard } from './app-version-card';

import { DansshipAPI, type AppVersionPolicy } from '@core/api';
import '@core/i18n';

const ok = (data: unknown) => ({ ok: true, data, error: null }) as never;
const refused = (error_code: string) => ({ ok: false, data: null, error: { body: { error_code } } }) as never;

const STORE = 'https://apps.apple.com/co/app/dansship/id1';
const POLICY: AppVersionPolicy = {
  store_url: STORE,
  minimum_version: null,
  next_minimum_version: null,
  deadline: null,
  updated_at: null,
  updated_by_name: null,
  active_window_days: 30,
  versions: [
    { version: '1.10.0', people: 61, status: 'ok' },
    { version: '1.9.0', people: 48, status: 'ok' },
    { version: '1.8.0', people: 34, status: 'ok' },
  ],
};
const BLOCKED: AppVersionPolicy = {
  ...POLICY,
  minimum_version: '1.9.0',
  versions: POLICY.versions.map((item, index) => (index === 2 ? { ...item, status: 'update_required' } : item)),
};

// Radix's Checkbox measures itself; jsdom has no ResizeObserver.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const api = DansshipAPI.appVersionsAdmin;
const show = (policy: AppVersionPolicy) => {
  const get = vi.spyOn(api, 'get').mockResolvedValue(ok(policy));
  render(<AppVersionCard />);

  return get;
};
const button = (name: string) => screen.findByRole<HTMLButtonElement>('button', { name });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('app update helpers', () => {
  it('only offers versions that leave an older one behind and are above the minimum', () => {
    expect(requestableVersions(POLICY).map(item => item.version)).toEqual(['1.10.0', '1.9.0']);
    expect(requestableVersions(BLOCKED).map(item => item.version)).toEqual(['1.10.0']);
  });

  it('does not count again the people already blocked', () => {
    expect(peopleBelow(POLICY, '1.10.0')).toBe(82);
    expect(peopleBelow(BLOCKED, '1.10.0')).toBe(48);
  });

  it('writes the day as on the calendar', () => {
    expect(weekdayAndDay('2027-01-08')).toBe('viernes, 8 de enero');
  });
});

describe('AppVersionCard', () => {
  it('asks for an update with a deadline only after checking the store', async () => {
    const get = show(POLICY);
    const request = vi.spyOn(api, 'requestUpdate').mockResolvedValue(ok(POLICY));
    fireEvent.click(await button('Pedir actualización'));

    const save = await button('Activar aviso');
    expect(save.disabled).toBe(true);
    expect(screen.getByText(/^82 personas verán el aviso/)).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(save);

    await waitFor(() =>
      expect(request).toHaveBeenCalledWith('ios', {
        version: '1.10.0',
        deadline: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        available_in_store: true,
      }),
    );
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });

  it('blocks now without a deadline and keeps the dialog open when it fails', async () => {
    show(POLICY);
    const request = vi.spyOn(api, 'requestUpdate').mockResolvedValue(refused('APP_VERSION_NOT_SEEN'));
    fireEvent.click(await button('Pedir actualización'));
    fireEvent.click(await screen.findByRole('radio', { name: /Bloquear ya/ }));
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(await button('Bloquear ahora'));

    await waitFor(() =>
      expect(request).toHaveBeenCalledWith('ios', { version: '1.10.0', deadline: null, available_in_store: true }),
    );
    expect(await button('Bloquear ahora')).toBeTruthy();
  });

  it('removes the block after confirming', async () => {
    show(BLOCKED);
    const remove = vi.spyOn(api, 'removeBlock').mockResolvedValue(ok(POLICY));
    fireEvent.click(await button('Quitar bloqueo'));
    expect(remove).not.toHaveBeenCalled();
    expect(await screen.findByText('¿Quitar el bloqueo?')).toBeTruthy();
    fireEvent.click(await button('Quitar bloqueo'));
    await waitFor(() => expect(remove).toHaveBeenCalledWith('ios'));
  });

  it('needs the store address first', async () => {
    show({ ...POLICY, store_url: null });
    const save = vi.spyOn(api, 'setStoreUrl').mockResolvedValue(ok(POLICY));
    expect((await button('Pedir actualización')).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Enlace de la App Store'), { target: { value: ` ${STORE} ` } });
    fireEvent.click(await button('Guardar enlace'));
    await waitFor(() => expect(save).toHaveBeenCalledWith('ios', STORE));
  });

  it('offers to try again when it does not load', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(refused('X'));
    render(<AppVersionCard />);
    expect(await button('Reintentar')).toBeTruthy();
  });
});
