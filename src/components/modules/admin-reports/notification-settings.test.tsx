import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NotificationSettings } from './notification-settings';

import { DansshipAPI, type NotificationConfig, type UpdateNotificationConfigPayload } from '@core/api';
import '@core/i18n';

const configs: Array<NotificationConfig> = [
  {
    type: 'class_seat_available',
    enabled: true,
    lead_time_hours: 1,
    lead_time_days: null,
    uses_lead_time_hours: true,
  },
  { type: 'class_reminder', enabled: true, lead_time_hours: 24, lead_time_days: 2, uses_lead_time_hours: false },
];

describe('NotificationSettings', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.spyOn(DansshipAPI.notificationsAdmin, 'getConfigs').mockResolvedValue({ ok: true, data: configs } as never);
    vi.spyOn(DansshipAPI.notificationsAdmin, 'updateConfig').mockImplementation(
      async (type: string, payload: UpdateNotificationConfigPayload) =>
        ({ ok: true, data: { ...configs.find(config => config.type === type)!, ...payload } }) as never,
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('offers the hours only where they change something, and saves them', async () => {
    render(<NotificationSettings />);

    expect(await screen.findByText('1 hora')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Editar' })).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('3 horas')).toBeTruthy();
    expect(DansshipAPI.notificationsAdmin.updateConfig).toHaveBeenCalledWith('class_seat_available', {
      enabled: true,
      lead_time_hours: 3,
      lead_time_days: null,
    });
  });

  it('keeps the lead times when only turning a type off', async () => {
    render(<NotificationSettings />);

    const [, reminder] = await screen.findAllByRole('switch');

    fireEvent.click(reminder);

    await waitFor(() => expect(reminder.getAttribute('aria-checked')).toBe('false'));
    expect(DansshipAPI.notificationsAdmin.updateConfig).toHaveBeenCalledWith('class_reminder', {
      enabled: false,
      lead_time_hours: 24,
      lead_time_days: 2,
    });
  });
});
