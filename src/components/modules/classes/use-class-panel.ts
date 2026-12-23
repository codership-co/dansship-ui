import { useCallback, useState } from 'react';

import { useHoldCampaigns } from '@contexts';
import { PublishedClass } from '@core/api';
import { useClassSeatAlerts } from '@hooks';

interface UseClassPanelOptions {
  /** Loads the classes on screen again; null when it failed and the old ones stay. */
  reload: (options?: { keepOnFailure?: boolean }) => Promise<Array<PublishedClass> | null>;
  onBookingChange?: () => void | Promise<void>;
}

/** The class open in the booking panel and what to refresh after a change in it. */
export function useClassPanel({ reload, onBookingChange }: UseClassPanelOptions) {
  const [selectedClass, setSelectedClass] = useState<PublishedClass | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const seatAlerts = useClassSeatAlerts();
  const { reload: reloadSeatAlerts } = seatAlerts;

  // A survey on top of the class panel would close it: it waits until the panel closes.
  useHoldCampaigns(isOpen);

  const openClass = useCallback((cls: PublishedClass) => {
    setSelectedClass(cls);
    setIsOpen(true);
  }, []);

  const handleBookingChange = useCallback(async () => {
    await reload();
    // Booking ends the seat alert of that person.
    await Promise.all([onBookingChange?.(), reloadSeatAlerts()]);
  }, [onBookingChange, reload, reloadSeatAlerts]);

  /** Reloads the list and the class open in the panel. */
  const handleClassOutdated = useCallback(async () => {
    const nextClasses = await reload({ keepOnFailure: true }).catch(() => null);

    if (!nextClasses) return;

    setSelectedClass(current => nextClasses.find(cls => cls.id === current?.id) ?? current);
  }, [reload]);

  return {
    openClass,
    seatAlerts,
    panelProps: {
      isOpen,
      onClose: () => setIsOpen(false),
      selectedClass,
      seatAlerts,
      onBookingChange: handleBookingChange,
      onClassOutdated: handleClassOutdated,
    },
  };
}
