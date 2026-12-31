import type { RentalItemQuantity, RentalSpaceGroup, RentalSpaceRoom, RentalSpaceSelection } from '@core/api';

/** What the person taps «Rentar» on: a room, or several rooms with one price. */
export type RentableSpace = { kind: 'room'; room: RentalSpaceRoom } | { kind: 'group'; group: RentalSpaceGroup };

export function spaceName(space: RentableSpace): string {
  return space.kind === 'room' ? space.room.name : space.group.name;
}

export function hasItems(space: RentableSpace): boolean {
  return space.kind === 'room' && space.room.items.length > 0;
}

/** Equipment chosen when the window opens: none (the whole room) if the room has a price. */
export function initialItems(space: RentableSpace): Array<RentalItemQuantity> | null {
  return space.kind === 'room' && !space.room.price ? firstItem(space.room) : null;
}

export function firstItem(room: RentalSpaceRoom): Array<RentalItemQuantity> {
  return room.items.slice(0, 1).map(({ resource_type }) => ({ resource_type, quantity: 1 }));
}

/** `items` is null for the whole space. */
export function toSelection(space: RentableSpace, items: Array<RentalItemQuantity> | null): RentalSpaceSelection {
  if (space.kind === 'group') return { space_group_id: space.group.id };

  return { room_id: space.room.id, ...(items ? { items } : {}) };
}

/** The lowest price a room can be rented for, with its price from several dates. */
export function cheapestPrice(room: RentalSpaceRoom) {
  return [...(room.price ? [room.price] : []), ...room.items.map(item => item.price)].sort(
    (left, right) => Number(left.price) - Number(right.price),
  )[0];
}
