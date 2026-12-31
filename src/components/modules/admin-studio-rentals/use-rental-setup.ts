import { type RentalCatalog, DansshipAPI, type RoomAvailabilityBlock } from '@core/api';
import { usePromise } from '@hooks';

interface RentalSetup {
  catalog: RentalCatalog;
  blocks: Array<RoomAvailabilityBlock>;
}

/** Prices and weekly hours of every room: together they tell what can be rented. */
export function useRentalSetup() {
  const { response, isLoading, reFetch } = usePromise(async (): Promise<RentalSetup | null> => {
    const { ok, data: catalog } = await DansshipAPI.studioRentalAdmin.getCatalog();

    if (!ok) return null;

    const lists = await Promise.all(
      catalog.rooms.map(room => DansshipAPI.studioRentalAdmin.listAvailabilityBlocks({ room_id: room.id })),
    );

    if (lists.some(list => !list.ok)) return null;

    return { catalog, blocks: lists.flatMap(list => list.data ?? []) };
  });

  return { setup: response, isLoading, hasError: !isLoading && response === null, reload: reFetch };
}
