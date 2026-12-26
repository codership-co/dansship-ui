import { format, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import {
  CancelledClassWarning,
  type ClassSeats,
  fullClassSeats,
  IssuedCuentaWarning,
  OverCapacityWarning,
} from '../admin-class-roster';

import { apiErrorCode } from './assisted-errors';
import { CompanionChooser } from './companion-chooser';
import { LentClassFields } from './lent-class-fields';

import {
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  Textarea,
} from '@components/ui';
import { useOrPermissions } from '@contexts';
import { type CompanionInput, DansshipAPI, type PersonSearchResult, type PublishedClass } from '@core/api';
import { PERMISSION } from '@core/permissions';
import { useCallablePromise, useDateLocale, usePromise } from '@hooks';

interface BookingConfirmDialogProps {
  person: PersonSearchResult;
  scheduledClass: PublishedClass;
  /** The class already took place: attendance is registered instead of a booking. */
  isHeld: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}

export function BookingConfirmDialog({
  person,
  scheduledClass,
  isHeld,
  onOpenChange,
  onDone,
}: BookingConfirmDialogProps) {
  const { t } = useTranslation('assisted');
  const locale = useDateLocale();
  const canGift = useOrPermissions([PERMISSION.CLASS_GIFT]);
  const canLend = useOrPermissions([PERMISSION.CLASS_LEND]) && !person.is_managed;
  const [reason, setReason] = useState('');
  const [gift, setGift] = useState(false);
  const [isLent, setIsLent] = useState(false);
  const [lender, setLender] = useState<PersonSearchResult | null>(null);
  const [isLenderReady, setIsLenderReady] = useState(false);
  const [withCompanion, setWithCompanion] = useState(false);
  const [companion, setCompanion] = useState<CompanionInput | null>(null);
  // Set when the API answered that the class is full: the next confirm goes over capacity.
  const [fullSeats, setFullSeats] = useState<ClassSeats | null>(null);
  // Same warnings as the class roster (ADR-024, addendum 2026-12-15): a cancelled class and an issued cuenta.
  const { response: rosterResponse, error: rosterError } = usePromise(
    () => DansshipAPI.bookingsAdmin.getAdminClassRoster(scheduledClass.id),
    isHeld,
    [scheduledClass.id],
  );
  const roster = rosterResponse?.ok ? rosterResponse.data : undefined;
  const cancellation = roster?.cancellation ?? null;
  const { call: book, isLoading } = useCallablePromise(
    (payload: Parameters<typeof DansshipAPI.assistedAdmin.book>[0]) => DansshipAPI.assistedAdmin.book(payload),
  );

  const start = parseISO(scheduledClass.start_time);
  const isTwoForOne = scheduledClass.two_for_one_eligible === true && !gift && !isLent;
  const needsReason = gift || isLent;
  const needsCompanion = withCompanion && isTwoForOne;
  // A held class waits for its warnings before it can be confirmed, as in the roster.
  const isLoadingWarnings = isHeld && !rosterResponse && !rosterError;
  const canSubmit =
    !isLoading &&
    !isLoadingWarnings &&
    (!needsReason || reason.trim().length > 0) &&
    (!isLent || isLenderReady) &&
    (!needsCompanion || companion !== null);

  const submit = async () => {
    const { ok, data, error } = await book({
      user_id: person.id,
      scheduled_class_id: scheduledClass.id,
      reason: reason.trim() || undefined,
      as_attended: isHeld,
      gift,
      companion: needsCompanion && companion ? companion : undefined,
      lender_user_id: isLent ? lender?.id : undefined,
      allow_over_capacity: fullSeats !== null,
    });
    const seats = fullClassSeats(error);

    if (seats) {
      setFullSeats(seats);

      return;
    }

    if (!ok || !data) {
      toast.error(
        t(`errors.${apiErrorCode(error)}`, {
          defaultValue: t('errors.generic'),
        }),
      );

      return;
    }

    if (data.companion_error_code) {
      toast.warning(
        t('class.companionFailed', {
          reason: t(`errors.${data.companion_error_code}`, {
            defaultValue: t('errors.generic'),
          }),
        }),
      );
    } else {
      toast.success(
        cancellation ? t('admin:roster.successReactivated') : t(isHeld ? 'class.attendanceDone' : 'class.bookingDone'),
      );
    }

    onDone();
    onOpenChange(false);
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{t(isHeld ? 'class.confirmAttendance' : 'class.confirmBooking')}</DialogTitle>
          <DialogDescription>
            {t('class.summary', {
              person: person.full_name,
              className: scheduledClass.class_definition?.name ?? '',
              date: format(start, 'PPPP', { locale }),
              time: format(start, 'p', { locale }),
            })}
          </DialogDescription>
        </DialogHeader>
        <div className='grid gap-3'>
          {isHeld && cancellation ? <CancelledClassWarning cancellation={cancellation} /> : null}
          {isHeld && roster?.instructor_payment_document_issued ? (
            <IssuedCuentaWarning
              excludesClass={Boolean(roster.instructor_payment_document_excludes_class)}
              rosterIsEmpty={roster.enrolled.length === 0}
            />
          ) : null}
          <p className='m-0 text-sm text-muted-foreground'>
            {t(gift ? 'class.noCreditUsed' : isLent ? 'class.lentPlanWillBeUsed' : 'class.planWillBeUsed')}
          </p>
          {canGift ? (
            <div className='flex items-start gap-2'>
              <Checkbox
                id='assisted-gift'
                checked={gift}
                onCheckedChange={value => {
                  setGift(value === true);
                  setIsLent(false);
                  setWithCompanion(false);
                  setFullSeats(null);
                }}
              />
              <Label htmlFor='assisted-gift' className='font-normal'>
                {t('class.gift')}
              </Label>
            </div>
          ) : null}
          {canLend ? (
            <div className='flex items-start gap-2'>
              <Checkbox
                id='assisted-lent'
                checked={isLent}
                onCheckedChange={value => {
                  setIsLent(value === true);
                  setLender(null);
                  setIsLenderReady(false);
                  setGift(false);
                  setWithCompanion(false);
                  setFullSeats(null);
                }}
              />
              <Label htmlFor='assisted-lent' className='font-normal'>
                {t('class.useOtherPlan')}
              </Label>
            </div>
          ) : null}
          {isLent ? (
            <LentClassFields
              person={person}
              lender={lender}
              scheduledClassId={scheduledClass.id}
              onLenderChange={setLender}
              onReadyChange={setIsLenderReady}
            />
          ) : null}
          <div className='grid gap-2'>
            <Label htmlFor='assisted-reason'>{needsReason ? t('class.giftReason') : t('class.reasonOptional')}</Label>
            <Textarea id='assisted-reason' value={reason} onChange={event => setReason(event.target.value)} />
          </div>
          {isTwoForOne ? (
            <div className='grid gap-3'>
              <div className='flex items-start gap-2'>
                <Checkbox
                  id='assisted-companion'
                  checked={withCompanion}
                  onCheckedChange={value => {
                    setWithCompanion(value === true);
                    setFullSeats(null);
                  }}
                />
                <Label htmlFor='assisted-companion' className='font-normal'>
                  {t(isHeld ? 'class.cameWithCompanion' : 'class.goesWithCompanion')}
                </Label>
              </div>
              {withCompanion ? <CompanionChooser onChange={setCompanion} excludeUserId={person.id} /> : null}
            </div>
          ) : null}
          {fullSeats ? <OverCapacityWarning seats={fullSeats} /> : null}
        </div>
        <DialogFooter>
          <Button color='primary' variant='outlined' type='button' onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button color='primary' variant='solid' type='button' disabled={!canSubmit} onClick={() => void submit()}>
            {fullSeats
              ? t(isHeld ? 'admin:roster.overCapacity.register' : 'admin:roster.overCapacity.book')
              : t(isHeld ? 'class.registerAttendance' : 'class.book')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
