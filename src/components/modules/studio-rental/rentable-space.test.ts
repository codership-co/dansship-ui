import { describe, expect, it } from 'vitest';

import { cheapestPrice, initialItems, toSelection } from './rentable-space';

import type { RentalSpaceRoom } from '@core/api';

const room: RentalSpaceRoom = {
  id: 'vuela',
  name: 'Salón Vuela',
  capacity: 8,
  description: null,
  image_url: null,
  price: { price: '100000.00', bulk_price: '90000.00' },
  items: [{ resource_type: 'pole', quantity: 2, price: { price: '25000.00', bulk_price: '20000.00' } }],
};

describe('rentable space', () => {
  it('shows the lowest price, of the room or of its equipment', () => {
    expect(cheapestPrice(room)?.price).toBe('25000.00');
    expect(cheapestPrice({ ...room, items: [] })?.price).toBe('100000.00');
  });

  it('starts with the whole room unless only its equipment is rented', () => {
    expect(initialItems({ kind: 'room', room })).toBeNull();
    expect(initialItems({ kind: 'room', room: { ...room, price: null } })).toEqual([
      { resource_type: 'pole', quantity: 1 },
    ]);
  });

  it('asks the API for the room, its equipment or the group', () => {
    const items = [{ resource_type: 'pole' as const, quantity: 1 }];

    expect(toSelection({ kind: 'room', room }, null)).toEqual({ room_id: 'vuela' });
    expect(toSelection({ kind: 'room', room }, items)).toEqual({ room_id: 'vuela', items });
    expect(toSelection({ kind: 'group', group: { id: 'piso' } as never }, null)).toEqual({ space_group_id: 'piso' });
  });
});
