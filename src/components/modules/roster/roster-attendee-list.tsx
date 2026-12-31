import type { ReactNode } from 'react';

import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { LuCircleCheck, LuCircleX } from 'react-icons/lu';

import { Spinner } from '@components/loaders';
import { Badge, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui';
import { type RosterStudent } from '@core/api';
import { classLevelLabelKey } from '@helpers';

export type AttendanceStatus = 'attended' | 'no_show';

/** «2x1»: the person came with a companion. */
export function TwoForOneTag() {
  const { t } = useTranslation();

  return (
    <Badge variant='outlineTertiary' size='small'>
      {t('instructor:roster.twoForOneTag')}
    </Badge>
  );
}

interface AttendanceActionsProps {
  student: RosterStudent;
  isPastStartTime: boolean;
  isUpdating: boolean;
  isDisabled: boolean;
  onAttendance: (bookingId: string, status: AttendanceStatus) => void;
  stacked?: boolean;
}

function AttendanceActions({
  student,
  isPastStartTime,
  isUpdating,
  isDisabled,
  onAttendance,
  stacked = false,
}: AttendanceActionsProps) {
  const { t } = useTranslation();
  const lockedTitle = !isPastStartTime ? t('instructor:roster.cannotMarkBeforeStart') : '';
  const hasAttended = student.status === 'attended';
  const isNoShow = student.status === 'no_show';

  return (
    <div className={`relative ${stacked ? 'grid grid-cols-2 gap-2 w-full' : 'inline-flex gap-2 justify-end'}`}>
      <Button
        color='primary'
        variant={hasAttended ? 'solid' : 'outlined'}
        size='small'
        onClick={() => onAttendance(student.id, 'attended')}
        disabled={!isPastStartTime || isDisabled}
        aria-pressed={hasAttended}
        className={`${stacked ? 'w-full' : ''} ${hasAttended ? 'bg-active-600 hover:bg-active-700' : ''}`}
        title={lockedTitle}
      >
        <LuCircleCheck className='h-4 w-4 mr-1' /> {t('instructor:roster.attended')}
      </Button>
      <Button
        color={isNoShow ? 'alert' : 'primary'}
        variant={isNoShow ? 'solid' : 'outlined'}
        size='small'
        onClick={() => onAttendance(student.id, 'no_show')}
        disabled={!isPastStartTime || isDisabled}
        aria-pressed={isNoShow}
        className={stacked ? 'w-full' : ''}
        title={lockedTitle}
      >
        <LuCircleX className='h-4 w-4 mr-1' /> {t('instructor:roster.noShow')}
      </Button>
      {isUpdating ? (
        <div className='absolute inset-0 flex items-center justify-center rounded-md bg-white/70'>
          <Spinner size='sm' />
        </div>
      ) : null}
    </div>
  );
}

interface RosterAttendeeListProps {
  attendees: Array<RosterStudent>;
  emptyLabel: string;
  isPastStartTime: boolean;
  /** The booking being saved; meanwhile nobody else can be marked. */
  updatingBookingId: string | null;
  onAttendance: (bookingId: string, status: AttendanceStatus) => void;
  renderName: (student: RosterStudent) => ReactNode;
  /** Only the admin sees the email (ADR-034, addendum 2026-12-30). */
  showEmail?: boolean;
}

/** The people of a class and their attendance: cards on a phone or tablet, a table on a computer. */
export function RosterAttendeeList({
  attendees,
  emptyLabel,
  isPastStartTime,
  updatingBookingId,
  onAttendance,
  renderName,
  showEmail = false,
}: RosterAttendeeListProps) {
  const { t } = useTranslation();
  const levelLabel = (student: RosterStudent) =>
    t(classLevelLabelKey(student.class_level) ?? 'instructor:roster.noLevel');
  const actionsFor = (student: RosterStudent) => ({
    student,
    isPastStartTime,
    isUpdating: updatingBookingId === student.id,
    isDisabled: updatingBookingId !== null,
    onAttendance,
  });

  return (
    <>
      <div className='lg:hidden space-y-3'>
        {attendees.length === 0 ? (
          <p className='text-center py-6 text-gray-500 text-sm'>{emptyLabel}</p>
        ) : (
          attendees.map(student => (
            <article key={student.id} className='rounded-xl border border-gray-200 bg-white p-4 grid gap-3'>
              <div className='grid gap-1 min-w-0'>
                <p className='m-0 font-semibold text-gray-900 truncate'>{renderName(student)}</p>
                {showEmail ? (
                  <p className='m-0 text-sm text-gray-500 break-words'>{student.user_email || '-'}</p>
                ) : null}
                <p className='m-0 text-sm text-gray-500 truncate'>{levelLabel(student)}</p>
              </div>
              <AttendanceActions {...actionsFor(student)} stacked />
            </article>
          ))
        )}
      </div>

      <div className='hidden lg:block border rounded-md bg-white'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('instructor:roster.studentName')}</TableHead>
              <TableHead>{t('common:level')}</TableHead>
              <TableHead className='text-right'>{t('instructor:roster.attendance')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {attendees.length === 0 ? (
              <TableRow>
                <TableCell colSpan={3} className='text-center py-6 text-gray-500'>
                  {emptyLabel}
                </TableCell>
              </TableRow>
            ) : (
              attendees.map(student => (
                <TableRow key={student.id}>
                  <TableCell className='font-medium'>
                    {renderName(student)}
                    {showEmail ? (
                      <span className='block font-normal text-muted-foreground'>{student.user_email || '-'}</span>
                    ) : null}
                  </TableCell>
                  <TableCell>{levelLabel(student)}</TableCell>
                  <TableCell className='text-right'>
                    <AttendanceActions {...actionsFor(student)} />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
