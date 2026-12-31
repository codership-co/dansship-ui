import { format } from 'date-fns';
import { Button } from 'polpo/components';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuSearch } from 'react-icons/lu';
import { Link } from 'react-router';

import { RosterAttendeeList, TwoForOneTag, type AttendanceStatus } from '../roster';

import { SpinnerLoader } from '@components/loaders';
import { Badge, BirthdayCake, Input } from '@components/ui';
import { useOrPermissions } from '@contexts';
import { DansshipAPI, InstructorUserSearchResult, RosterStudent } from '@core/api';
import { PageURLS } from '@core/constants';
import { InstructorPermissions } from '@core/permissions';
import { captureUnexpectedException } from '@core/sentry';
import { rosterStudentName, splitRosterAttendees } from '@helpers';
import { useDateLocale, usePromise, useInstructorRoster } from '@hooks';

interface ClassRosterProps {
  classId: string;
  className: string;
  startTime: string;
}

function studentDisplayName(student: RosterStudent) {
  return rosterStudentName(student, student.user_id);
}

function StudentName({ classId, student }: { classId: string; student: RosterStudent }) {
  const { t } = useTranslation();
  const canViewProfile = useOrPermissions(InstructorPermissions.studentProfile);
  const name = studentDisplayName(student);
  const tag = student.is_two_for_one ? <TwoForOneTag /> : null;

  const milestone = student.class_milestone ? (
    <Badge variant='outlineTertiary' size='small' className='bg-tertiary-100 text-tertiary-800'>
      {t('rewards:roster.milestone', { count: student.class_milestone })}
    </Badge>
  ) : null;

  const birthday = student.has_birthday_on_class_day ? (
    <BirthdayCake label={t('instructor:roster.birthdayOnClassDay')} />
  ) : null;

  const nameNode = canViewProfile ? (
    <Link
      to={PageURLS.instructor.studentProfile(classId, student.user_id)}
      viewTransition
      className='text-primary font-semibold hover:underline'
    >
      {name}
    </Link>
  ) : (
    name
  );

  return (
    <span className='inline-flex min-w-0 items-center gap-2'>
      {nameNode}
      {birthday}
      {milestone}
      {tag}
    </span>
  );
}

export function ClassRoster({ classId, className, startTime }: ClassRosterProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const { markAttendance, manualAddStudent, isAdding } = useInstructorRoster();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<InstructorUserSearchResult | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const {
    response: roster,
    isLoading,
    reFetch: reFetchRoster,
  } = usePromise(() => DansshipAPI.instructors.getClassRoster(classId));

  useEffect(() => {
    if (!roster || roster.ok) {
      return;
    }

    captureUnexpectedException(roster.error ?? new Error('Instructor roster load failed'), {
      tags: { flow: 'instructor.roster.load', class_id: classId },
    });
  }, [roster, classId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 600);

    return () => clearTimeout(timer);
  }, [searchInput]);

  const trimmedSearch = debouncedSearch.trim();
  const { response: searchedUsers, isLoading: isSearchingUsers } = usePromise(
    () => DansshipAPI.instructors.searchUsersByEmail(trimmedSearch),
    trimmedSearch.length > 2,
    [trimmedSearch],
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);

    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleAttendance = async (bookingId: string, status: AttendanceStatus) => {
    setUpdatingBookingId(bookingId);

    try {
      const updated = await markAttendance(bookingId, { status });

      if (updated) {
        await reFetchRoster();
      }
    } finally {
      setUpdatingBookingId(null);
    }
  };

  const handleManualAdd = async () => {
    if (!selectedUser) return;

    try {
      await manualAddStudent(classId, { user_id: selectedUser.id });
      setSearchInput('');
      setDebouncedSearch('');
      setSelectedUser(null);
    } catch {
      // Error handled by hook toast
    }
  };

  const handleSearchInputChange = (value: string) => {
    setSearchInput(value);
    setSelectedUser(null);
    setIsDropdownOpen(true);
  };

  const handleSelectUser = (user: InstructorUserSearchResult) => {
    setSelectedUser(user);
    setSearchInput(user.email);
    setIsDropdownOpen(false);
  };

  const isPastStartTime = new Date(startTime) < new Date();

  if (isLoading && !roster) {
    return (
      <div className='py-8 flex justify-center'>
        <SpinnerLoader />
      </div>
    );
  }

  const enrolled = roster?.data?.enrolled?.filter(s => s.status !== 'cancelled') ?? [];
  const { students, instructorAttendees } = splitRosterAttendees(enrolled);
  const capacity = roster?.data?.capacity ?? 0;

  const searchDropdown =
    isDropdownOpen && trimmedSearch.length > 2 ? (
      <div className='absolute left-0 right-0 lg:right-auto top-11 z-20 w-full lg:w-80 max-h-60 overflow-auto rounded-md border border-gray-200 bg-white shadow-lg'>
        {!isSearchingUsers && (!searchedUsers?.ok || searchedUsers?.data?.length === 0) ? (
          <div className='px-4 py-3 text-sm text-gray-500'>{t('common:noUsersFound')}</div>
        ) : (
          <ul className='py-1'>
            {searchedUsers?.data?.map(user => (
              <li
                key={user.id}
                onClick={() => handleSelectUser(user)}
                className='cursor-pointer border-b px-4 py-2 text-sm hover:bg-purple-50 last:border-0'
              >
                <div className='font-medium'>{user.email}</div>
                <div className='text-xs text-gray-400'>ID: {user.id}</div>
              </li>
            ))}
          </ul>
        )}
      </div>
    ) : null;

  return (
    <div className='space-y-8'>
      <div>
        <h2 className='text-xl font-bold text-gray-900'>{className} - Roster</h2>
        <p className='text-gray-500 text-sm'>{format(new Date(startTime), 'EEEE, MMMM do yyyy h:mm a', { locale })}</p>
      </div>

      <div className='space-y-4'>
        <div className='flex flex-col gap-4 lg:flex-row lg:justify-between lg:items-end'>
          <h3 className='text-lg font-semibold text-gray-800 m-0'>
            {t('instructor:roster.enrolledStudents', { count: students.length, capacity })}
          </h3>

          <div className='relative flex flex-col gap-2 sm:flex-row sm:items-center w-full lg:w-auto' ref={dropdownRef}>
            <div className='relative w-full lg:w-80'>
              <Input
                placeholder={t('instructor:roster.searchPlaceholder')}
                value={searchInput}
                onChange={e => handleSearchInputChange(e.target.value)}
                onFocus={() => setIsDropdownOpen(true)}
                className='w-full'
              />
              {isSearchingUsers ? (
                <div className='absolute right-3 top-2.5'>
                  <SpinnerLoader className='h-4 w-4 text-gray-400' />
                </div>
              ) : (
                <LuSearch className='absolute right-3 top-2.5 h-4 w-4 text-gray-400' />
              )}
              {searchDropdown}
            </div>
            <Button
              color='primary'
              variant='solid'
              onClick={handleManualAdd}
              disabled={isAdding || !selectedUser}
              className='w-full sm:w-auto shrink-0'
            >
              {isAdding ? t('instructor:roster.adding') : t('instructor:roster.manualAdd')}
            </Button>
          </div>
        </div>

        <RosterAttendeeList
          renderName={student => <StudentName classId={classId} student={student} />}
          attendees={students}
          emptyLabel={t('instructor:roster.noStudents')}
          isPastStartTime={isPastStartTime}
          updatingBookingId={updatingBookingId}
          onAttendance={handleAttendance}
        />
      </div>

      {instructorAttendees.length > 0 ? (
        <div className='space-y-4'>
          <h3 className='text-lg font-semibold text-gray-800 m-0'>{t('instructor:roster.instructorAttendees')}</h3>
          <RosterAttendeeList
            renderName={student => <StudentName classId={classId} student={student} />}
            attendees={instructorAttendees}
            emptyLabel={t('instructor:roster.noStudents')}
            isPastStartTime={isPastStartTime}
            updatingBookingId={updatingBookingId}
            onAttendance={handleAttendance}
          />
        </div>
      ) : null}

      {!isPastStartTime && (
        <p className='text-sm text-gray-500 italic mt-4 text-center'>{t('instructor:roster.attendanceNote')}</p>
      )}
    </div>
  );
}
