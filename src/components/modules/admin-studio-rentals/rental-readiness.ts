import type { RentalCatalogGroup, RentalCatalogRoom, RoomAvailabilityBlock } from '@core/api';

/** What is missing before people can rent a space; null when it is ready. */
export type RentalLack = 'priceAndHours' | 'price' | 'hours' | 'inactive';

function lackOf(hasPrice: boolean, hasHours: boolean): RentalLack | null {
  if (hasPrice) return hasHours ? null : 'hours';

  return hasHours ? 'price' : 'priceAndHours';
}

const hasHours = (roomId: string, blocks: Array<RoomAvailabilityBlock>) =>
  blocks.some(block => block.room_id === roomId && block.is_active);

export function roomLack(room: RentalCatalogRoom, blocks: Array<RoomAvailabilityBlock>): RentalLack | null {
  const hasPrice = Boolean(room.rate?.is_active) || room.items.some(item => item.rate?.is_active && item.quantity > 0);

  return lackOf(hasPrice, hasHours(room.id, blocks));
}

/** A group takes all its rooms, so each one needs hours. */
export function groupLack(group: RentalCatalogGroup, blocks: Array<RoomAvailabilityBlock>): RentalLack | null {
  if (!group.is_active) return 'inactive';

  return lackOf(
    Boolean(group.rate?.is_active),
    group.rooms.every(room => hasHours(room.id, blocks)),
  );
}

export interface BlockHours {
  id?: string;
  day_of_week: string;
  start: number;
  end: number;
}

/** «09:30:00» as 9.5. An end at midnight is 24. */
export function clockToHour(time: string, isEnd = false): number {
  const [hours, minutes] = time.split(':').map(Number);
  const hour = hours + minutes / 60;

  return isEnd && hour === 0 ? 24 : hour;
}

export function hourToClock(hour: number): string {
  const minutes = Math.round((hour % 1) * 60);

  return `${String(Math.floor(hour)).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`;
}

export function overlapsBlock(hours: BlockHours, blocks: Array<RoomAvailabilityBlock>): boolean {
  return blocks.some(
    block =>
      block.id !== hours.id &&
      block.day_of_week === hours.day_of_week &&
      hours.start < clockToHour(block.end_time, true) &&
      hours.end > clockToHour(block.start_time),
  );
}
