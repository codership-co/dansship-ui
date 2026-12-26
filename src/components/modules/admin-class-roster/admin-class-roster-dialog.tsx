import { Button } from 'polpo/components';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { EventoRoster } from '../admin-eventos/evento-roster';

import { AdminRosterTable } from './admin-roster-table';
import { ClassHistorySection } from './class-cancellation';
import { ClassWaitingForSeatSection } from './class-waiting-for-seat';
import { OverCapacityBadge } from './over-capacity';
import { RefundClassCreditsDialog } from './refund-class-credits-dialog';
import { RetroactiveAttendanceDialog } from './retroactive-attendance-dialog';

import { SpinnerLoader } from '@components/loaders';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@components/ui';
import { useOrPermissions } from '@contexts';
import { DansshipAPI } from '@core/api';
import { AdminPermissions } from '@core/permissions';
import { countEnrolled, splitRosterAttendees } from '@helpers';
import { usePromise } from '@hooks';

interface AdminClassRosterDialogProps {
  kind: 'class' | 'event';
  id: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
}

export function AdminClassRosterDialog({ kind, id, open, onOpenChange, title }: AdminClassRosterDialogProps) {
  const { t } = useTranslation();
  const [isRetroactiveOpen, setIsRetroactiveOpen] = useState(false);
  const [isRefundOpen, setIsRefundOpen] = useState(false);
  const canRefundCredits = useOrPermissions(AdminPermissions.classCreditRefund);
  const isClass = kind === 'class';
  const {
    response: classResponse,
    isLoading: isLoadingClass,
    error: classError,
    reFetch: reFetchClass,
  } = usePromise(() => DansshipAPI.bookingsAdmin.getAdminClassRoster(id), Boolean(id) && open && isClass, [id, kind]);
  const {
    response: eventResponse,
    isLoading: isLoadingEvent,
    error: eventError,
  } = usePromise(() => DansshipAPI.eventosAdmin.listRoster(id), Boolean(id) && open && !isClass, [id, kind]);

  const roster = classResponse?.data;
  const enrolled = roster?.enrolled ?? [];
  const { students, instructorAttendees } = splitRosterAttendees(enrolled);
  const capacity = roster?.capacity ?? 0;
  const eventRows = eventResponse?.data ?? [];
  const isLoading = isClass ? isLoadingClass : isLoadingEvent;
  const hasError = isClass
    ? Boolean(classError) || Boolean(classResponse && !classResponse.ok)
    : Boolean(eventError) || Boolean(eventResponse && !eventResponse.ok);
  const isPastStartTime = Boolean(roster?.start_time && new Date(roster.start_time) < new Date());
  const canRegisterRetroactive = Boolean(roster?.can_register_retroactive_attendance);
  const refundableCount = roster?.refundable_count ?? 0;
  const canRefundClass = isClass && canRefundCredits && refundableCount > 0;

  useEffect(() => {
    if (!open) {
      setIsRetroactiveOpen(false);
      setIsRefundOpen(false);
    }
  }, [open]);

  const classTitle = title ? t('schedules:classRoster', { name: title }) : t('admin:roster.title');
  const eventTitle = title ? t('schedules:eventRoster', { name: title }) : t('eventos:admin.roster');

  return (
    <>
      <Dialog open={open} onOpenChange={nextOpen => !isRetroactiveOpen && !isRefundOpen && onOpenChange(nextOpen)}>
        <DialogContent className='sm:max-w-4xl max-h-[92vh] overflow-y-auto'>
          <DialogHeader>
            <DialogTitle>{isClass ? classTitle : eventTitle}</DialogTitle>
            <DialogDescription>
              {isLoading
                ? t('admin:roster.loading')
                : hasError
                  ? t('admin:roster.notFound')
                  : isClass
                    ? !roster
                      ? t('admin:roster.notFound')
                      : t('admin:roster.enrolled', {
                          count: countEnrolled(students),
                          capacity,
                        })
                    : t('eventos:admin.rosterEnrolled', {
                        count: eventRows.length,
                      })}
            </DialogDescription>
            {isClass && roster ? (
              <div className='empty:hidden'>
                <OverCapacityBadge enrolled={countEnrolled(students)} capacity={capacity} />
              </div>
            ) : null}
          </DialogHeader>

          {isLoading ? (
            <div className='grid place-content-center py-10'>
              <SpinnerLoader message={t('admin:roster.loading')} />
            </div>
          ) : hasError || (isClass && !roster) ? (
            <p className='py-8 text-center text-sm text-muted-foreground'>{t('admin:roster.notFound')}</p>
          ) : isClass ? (
            <div className='grid grid-cols-1 gap-6'>
              {canRefundClass || canRegisterRetroactive ? (
                <div className='flex flex-wrap items-center gap-2'>
                  {canRefundClass ? (
                    <Button color='primary' variant='outlined' type='button' onClick={() => setIsRefundOpen(true)}>
                      {t('admin:roster.refundCredits')}
                    </Button>
                  ) : null}
                  {canRegisterRetroactive ? (
                    <Button color='primary' variant='solid' type='button' onClick={() => setIsRetroactiveOpen(true)}>
                      {t('admin:roster.registerRetroactive')}
                    </Button>
                  ) : null}
                </div>
              ) : null}
              {!isPastStartTime ? (
                <p className='text-sm text-muted-foreground'>{t('admin:roster.attendanceNote')}</p>
              ) : null}
              <AdminRosterTable
                attendees={students}
                emptyLabel={t('admin:roster.noStudents')}
                isPastStartTime={isPastStartTime}
                onAttendanceUpdated={() => void reFetchClass()}
              />
              {instructorAttendees.length > 0 ? (
                <section className='grid grid-cols-1 gap-3'>
                  <h5 className='text-sm font-semibold'>{t('admin:roster.instructorAttendees')}</h5>
                  <AdminRosterTable
                    attendees={instructorAttendees}
                    emptyLabel={t('admin:roster.noStudents')}
                    isPastStartTime={isPastStartTime}
                    onAttendanceUpdated={() => void reFetchClass()}
                  />
                </section>
              ) : null}
              <ClassHistorySection history={roster?.history} />
              <ClassWaitingForSeatSection waiting={roster?.waiting_for_seat} />
            </div>
          ) : (
            <EventoRoster rows={eventRows} />
          )}
        </DialogContent>
      </Dialog>
      {isClass && id ? (
        <RetroactiveAttendanceDialog
          classId={id}
          open={isRetroactiveOpen}
          onOpenChange={setIsRetroactiveOpen}
          instructorPaymentDocumentIssued={Boolean(roster?.instructor_payment_document_issued)}
          instructorPaymentDocumentExcludesClass={Boolean(roster?.instructor_payment_document_excludes_class)}
          rosterIsEmpty={enrolled.length === 0}
          cancellation={roster?.cancellation}
          onRegistered={() => void reFetchClass()}
        />
      ) : null}
      {canRefundClass ? (
        <RefundClassCreditsDialog
          classId={id}
          open={isRefundOpen}
          onOpenChange={setIsRefundOpen}
          refundableCount={refundableCount}
          onRefunded={() => void reFetchClass()}
        />
      ) : null}
    </>
  );
}
