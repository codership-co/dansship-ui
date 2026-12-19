import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useClassSeatAlerts } from './use-class-seat-alerts';

import { DANSSHIP_ERROR_CODE, DansshipAPI, DansshipAPIError } from '@core/api';
import '@core/i18n';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
const auth = vi.hoisted(() => ({ isAuthenticated: true, user: { id: 'me' } as { id: string } | null }));

vi.mock('sonner', () => ({ toast }));
vi.mock('@contexts', () => ({ useAuth: () => auth }));

const alert = (attendee: string) => ({
  scheduled_class_id: 'class-1',
  attendee_user_id: attendee,
  activated_at: '2026-12-17T20:00:00Z',
});

const apiError = (errorCode: DANSSHIP_ERROR_CODE) =>
  new DansshipAPIError({ error_code: errorCode, message: errorCode } as never, 400, errorCode);

describe('useClassSeatAlerts', () => {
  beforeEach(() => {
    auth.isAuthenticated = true;
    auth.user = { id: 'me' };
    vi.spyOn(DansshipAPI.bookings, 'getSeatAlerts').mockResolvedValue({ ok: true, data: [alert('minor-1')] } as never);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.values(toast).forEach(mock => mock.mockReset());
  });

  it('tells the alerts of each person apart, and any of them without an attendee', async () => {
    const { result } = renderHook(() => useClassSeatAlerts());

    await waitFor(() => expect(result.current.isActive('class-1')).toBe(true));
    expect(result.current.isActive('class-1', 'minor-1')).toBe(true);
    expect(result.current.isActive('class-1', 'me')).toBe(false);
    expect(result.current.isActive('class-2')).toBe(false);
  });

  it('asks for nothing without a session', () => {
    auth.isAuthenticated = false;
    auth.user = null;
    const { result } = renderHook(() => useClassSeatAlerts());

    expect(DansshipAPI.bookings.getSeatAlerts).not.toHaveBeenCalled();
    expect(result.current.isActive('class-1')).toBe(false);
  });

  it('activates the alert and reloads the list', async () => {
    vi.spyOn(DansshipAPI.bookings, 'activateSeatAlert').mockResolvedValue({ ok: true, data: alert('me') } as never);
    const { result } = renderHook(() => useClassSeatAlerts());

    await waitFor(() => expect(result.current.isActive('class-1')).toBe(true));
    vi.mocked(DansshipAPI.bookings.getSeatAlerts).mockResolvedValue({ ok: true, data: [alert('me')] } as never);

    await act(async () => {
      expect(await result.current.activate('class-1', 'me')).toEqual({ ok: true });
    });

    expect(DansshipAPI.bookings.activateSeatAlert).toHaveBeenCalledWith('class-1', 'me');
    expect(result.current.isActive('class-1', 'me')).toBe(true);
    expect(toast.success).toHaveBeenCalledWith('Listo. Te escribimos apenas se libere un cupo.');
  });

  it('says there is already a seat and marks the class as outdated', async () => {
    vi.spyOn(DansshipAPI.bookings, 'activateSeatAlert').mockResolvedValue({
      ok: false,
      error: apiError(DANSSHIP_ERROR_CODE.CLASS_SEAT_ALERT_CLASS_NOT_FULL),
    } as never);
    const { result } = renderHook(() => useClassSeatAlerts());

    await act(async () => {
      expect(await result.current.activate('class-1', 'me')).toEqual({ ok: false, isClassOutdated: true });
    });

    expect(toast.info).toHaveBeenCalledWith('¡Ya hay cupo en esta clase! Reserva pronto para asegurar tu lugar.');
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('shows a generic error for an unexpected failure', async () => {
    vi.spyOn(DansshipAPI.bookings, 'activateSeatAlert').mockResolvedValue({
      ok: false,
      error: new Error('boom'),
    } as never);
    const { result } = renderHook(() => useClassSeatAlerts());

    await act(async () => {
      expect(await result.current.activate('class-1', 'me')).toEqual({ ok: false, isClassOutdated: false });
    });

    expect(toast.error).toHaveBeenCalledWith('No pudimos activar el aviso. Inténtalo de nuevo.');
  });

  it('removes the alert, and says so when it fails', async () => {
    const removeSeatAlert = vi
      .spyOn(DansshipAPI.bookings, 'removeSeatAlert')
      .mockResolvedValueOnce({ ok: true } as never)
      .mockResolvedValueOnce({ ok: false, error: new Error('boom') } as never);
    const { result } = renderHook(() => useClassSeatAlerts());

    await act(async () => {
      expect(await result.current.remove('class-1', 'minor-1')).toBe(true);
    });
    expect(removeSeatAlert).toHaveBeenCalledWith('class-1', 'minor-1');
    expect(toast.success).toHaveBeenCalledWith('Quitaste el aviso de esta clase.');

    await act(async () => {
      expect(await result.current.remove('class-1', 'minor-1')).toBe(false);
    });
    expect(toast.error).toHaveBeenCalledWith('No pudimos quitar el aviso. Inténtalo de nuevo.');
  });
});
