import { describe, expect, it } from 'vitest';

import { clockToHour, groupLack, hourToClock, overlapsBlock, roomLack } from './rental-readiness';

import type { RentalCatalogGroup, RentalCatalogRoom, RoomAvailabilityBlock } from '@core/api';

const block = (changes = {}): RoomAvailabilityBlock => ({
  id: 'b1',
  room_id: 'nova',
  day_of_week: 'monday',
  start_time: '08:00:00',
  end_time: '12:00:00',
  is_active: true,
  ...changes,
});
const rate = { is_active: true } as RentalCatalogRoom['rate'];
const room = (changes = {}): RentalCatalogRoom => ({ id: 'nova', name: 'Nova', rate, items: [], ...changes });

describe('rental readiness', () => {
  it('needs an active price and active hours', () => {
    expect(roomLack(room(), [block()])).toBeNull();
    expect(roomLack(room({ rate: null }), [block()])).toBe('price');
    expect(roomLack(room(), [block({ is_active: false })])).toBe('hours');
    expect(roomLack(room({ rate: null }), [])).toBe('priceAndHours');
    expect(roomLack(room({ rate: null, items: [{ resource_type: 'pole', quantity: 2, rate }] }), [block()])).toBeNull();
  });

  it('needs hours in every room of a group', () => {
    const group = {
      is_active: true,
      rate,
      rooms: [
        { id: 'nova', name: '' },
        { id: 'bloom', name: '' },
      ],
    } as RentalCatalogGroup;

    expect(groupLack(group, [block()])).toBe('hours');
    expect(groupLack(group, [block(), block({ id: 'b2', room_id: 'bloom' })])).toBeNull();
    expect(groupLack({ ...group, is_active: false }, [])).toBe('inactive');
  });

  it('finds hours that cross on the same day, but not with itself', () => {
    const hours = { day_of_week: 'monday', start: 11, end: 13 };

    expect(overlapsBlock(hours, [block()])).toBe(true);
    expect(overlapsBlock({ ...hours, id: 'b1' }, [block()])).toBe(false);
    expect(overlapsBlock({ ...hours, start: 12 }, [block()])).toBe(false);
    expect(overlapsBlock({ ...hours, day_of_week: 'tuesday' }, [block()])).toBe(false);
  });

  it('keeps hours that are not on the hour', () => {
    expect(clockToHour('09:30:00')).toBe(9.5);
    expect(hourToClock(9.5)).toBe('09:30:00');
    expect(clockToHour('00:00:00', true)).toBe(24);
  });
});
