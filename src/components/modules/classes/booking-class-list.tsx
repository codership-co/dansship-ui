import { BookingClassCard } from './booking-class-card';

import { MyBooking, PublishedClass } from '@core/api';
import { hasOverlap } from '@helpers';

interface BookingClassListProps {
  classes: Array<PublishedClass>;
  myBookings: Array<MyBooking>;
  canBookForOthers: boolean;
  hasSeatAlert: (classId: string) => boolean;
  onSelect: (bookingClass: PublishedClass) => void;
}

export function BookingClassList({
  classes,
  myBookings,
  canBookForOthers,
  hasSeatAlert,
  onSelect,
}: BookingClassListProps) {
  return (
    <section className='grid gap-12'>
      {classes.map((bookingClass, i) => (
        <section
          key={bookingClass.id}
          className='booking-card transition-all animate-in fade-in slide-in-from-left duration-300 fill-mode-backwards'
          style={{ animationDelay: `${100 * (i + 2)}ms` }}
        >
          <BookingClassCard
            bookingClass={bookingClass}
            hasOverlap={cls => hasOverlap(cls, myBookings)}
            canBookForOthers={canBookForOthers}
            hasSeatAlert={hasSeatAlert(bookingClass.id)}
            onClick={() => onSelect(bookingClass)}
          />
        </section>
      ))}
    </section>
  );
}
