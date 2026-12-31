import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { RosterAttendeeList, TwoForOneTag, type AttendanceStatus } from '../roster';

import { CancelledBookingsSection } from './cancelled-bookings';
import { ClassHistorySection } from './class-cancellation';
import { ClassWaitingForSeatSection } from './class-waiting-for-seat';

import { type ClassRosterResponse, type RosterStudent } from '@core/api';
import { rosterStudentName, splitCancelledBookings, splitRosterAttendees } from '@helpers';
import { useAdminRoster } from '@hooks';

interface AdminClassRosterProps {
  roster: ClassRosterResponse;
  onAttendanceUpdated: () => void;
}

function AdminAttendeeName({ student }: { student: RosterStudent }) {
  return (
    <span className='inline-flex max-w-full min-w-0 items-center gap-2'>
      <span className='truncate'>{rosterStudentName(student)}</span>
      {student.is_two_for_one ? <TwoForOneTag /> : null}
    </span>
  );
}

/** What the admin sees of a class, in the roster page and in the dialog of the schedule builder. */
export function AdminClassRoster({ roster, onAttendanceUpdated }: AdminClassRosterProps) {
  const { t } = useTranslation();
  const { adjustAttendance } = useAdminRoster();
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null);
  const { active, cancelled } = splitCancelledBookings(roster.enrolled);
  const { students, instructorAttendees } = splitRosterAttendees(active);
  const isPastStartTime = Boolean(roster.start_time && new Date(roster.start_time) < new Date());

  const handleAttendance = async (bookingId: string, status: AttendanceStatus) => {
    setUpdatingBookingId(bookingId);

    try {
      if (await adjustAttendance(bookingId, { status })) {
        onAttendanceUpdated();
      }
    } finally {
      setUpdatingBookingId(null);
    }
  };

  const listProps = {
    emptyLabel: t('admin:roster.noStudents'),
    isPastStartTime,
    updatingBookingId,
    onAttendance: handleAttendance,
    renderName: (student: RosterStudent) => <AdminAttendeeName student={student} />,
    showEmail: true,
  };

  return (
    <div className='grid grid-cols-1 gap-6'>
      {!isPastStartTime ? (
        <p className='m-0 text-sm text-muted-foreground'>{t('admin:roster.attendanceNote')}</p>
      ) : null}
      <div>
        <RosterAttendeeList attendees={students} {...listProps} />
      </div>
      {instructorAttendees.length > 0 ? (
        <section className='grid grid-cols-1 gap-3'>
          <h5 className='text-sm font-semibold'>{t('admin:roster.instructorAttendees')}</h5>
          <RosterAttendeeList attendees={instructorAttendees} {...listProps} />
        </section>
      ) : null}
      <CancelledBookingsSection bookings={cancelled} />
      <ClassHistorySection history={roster.history} />
      <ClassWaitingForSeatSection waiting={roster.waiting_for_seat} />
    </div>
  );
}
