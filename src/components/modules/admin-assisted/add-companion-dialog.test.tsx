import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AddCompanionDialog } from './booking-dialogs';

import { type AssistedBookingItem, DANSSHIP_ERROR_CODE, DansshipAPI, DansshipAPIError } from '@core/api';
import '@core/i18n';

vi.mock('./companion-chooser', () => ({
  CompanionChooser: ({ onChange }: { onChange: (companion: object) => void }) => (
    <button type='button' onClick={() => onChange({ user_id: 'friend-1' })}>
      Elegir acompañante
    </button>
  ),
}));

describe('AddCompanionDialog', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('adds the companion to a full class only after a second confirmation', async () => {
    const add = vi
      .spyOn(DansshipAPI.assistedAdmin, 'addCompanion')
      .mockResolvedValueOnce({
        ok: false,
        error: new DansshipAPIError(
          {
            error_code: DANSSHIP_ERROR_CODE.BOOKING_CLASS_FULL,
            details: { capacity: 10, enrolled_count: 10, seats_needed: 1 },
          } as never,
          409,
        ),
      } as never)
      .mockResolvedValueOnce({ ok: true, data: {} } as never);
    const onDone = vi.fn();

    render(
      <AddCompanionDialog
        booking={{ id: 'booking-1', class_name: 'Bachata', start_time: '2026-12-01T23:30:00Z' } as AssistedBookingItem}
        userId='user-1'
        onOpenChange={vi.fn()}
        onDone={onDone}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Elegir acompañante' }));
    fireEvent.click(screen.getByRole('button', { name: 'Agregar' }));

    expect(await screen.findByText('Si continúas, quedará en 11/10.')).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Agregar de todas formas' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(add).toHaveBeenNthCalledWith(1, 'booking-1', {
      companion: { user_id: 'friend-1' },
      allow_over_capacity: false,
    });
    expect(add).toHaveBeenNthCalledWith(2, 'booking-1', {
      companion: { user_id: 'friend-1' },
      allow_over_capacity: true,
    });
  });
});
