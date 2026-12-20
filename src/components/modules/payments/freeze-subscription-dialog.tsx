import { format, parseISO } from 'date-fns';
import { Button } from 'polpo/components';
import { useEffect, useState, type ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { LuCalendarCheck, LuCircleCheck, LuMinus, LuPlus, LuSnowflake } from 'react-icons/lu';
import { useNavigate } from 'react-router';

import {
  Badge,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@components/ui';
import {
  DansshipAPI,
  DansshipAPIError,
  type ActiveSubscription,
  type SubscriptionFreezePreview,
  type SubscriptionUnfreezePreview,
} from '@core/api';
import { PageURLS } from '@core/constants';
import {
  formatFreezeDay,
  formatFreezeLongDay,
  formatFreezeShortDay,
  freezeBlockFromErrorCode,
  freezeDaysBetween,
  isAlreadyResumed,
  shiftFreezeDay,
  toColombiaDateKey,
  type FreezeBlock,
} from '@helpers';
import { useDateLocale } from '@hooks';

export type FreezeDialogMode = 'freeze' | 'unfreeze' | 'scheduled';

type View = 'freeze' | 'edit' | 'scheduled' | 'cancel' | 'unfreeze';
type Phase = 'form' | 'processing' | 'success' | 'error';
type Outcome =
  | { kind: 'freeze'; back: string; expiration: string | null }
  | { kind: 'schedule' | 'edit'; from: string; to: string }
  | { kind: 'cancel' }
  | { kind: 'unfreeze'; expiration: string };

/** Blocks that leave nothing to choose: the dialog only explains them. */
const BLOCKING_VIEW: ReadonlySet<FreezeBlock> = new Set(['own_deadline_credits', 'recovery_pending']);

interface FreezeSubscriptionDialogProps {
  subscription: ActiveSubscription | null;
  mode: FreezeDialogMode;
  audience: 'student' | 'admin';
  /** The student's name, for the admin's copy. */
  personName?: string | null;
  onClose: () => void;
  /** The plan changed: reload it. */
  onDone: () => void;
  /** Admin: open the student's bookings. The student goes to Mis reservas. */
  onGoBookings?: () => void;
}

function SummaryRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className='flex items-baseline gap-2 py-1.5 text-sm'>
      <span className='shrink-0 text-muted-foreground'>{label}</span>
      <span className='min-w-4 flex-1 border-b border-dotted border-gray-300' />
      {/* Dates never split across lines (on a phone «dic» ended up alone). */}
      <span className='shrink-0 whitespace-nowrap font-semibold text-right'>{value}</span>
    </div>
  );
}

/**
 * «Congelar plan» for the student (Mis suscripciones) and the admin (Vista 360),
 * by Bogotá days and schedulable (ADR-004, addendum 2026-12-18). Every rule and
 * date comes from the API; the dialog only shows them.
 */
export function FreezeSubscriptionDialog({
  subscription,
  mode,
  audience,
  personName,
  onClose,
  onDone,
  onGoBookings,
}: FreezeSubscriptionDialogProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  const navigate = useNavigate();
  const open = subscription !== null;
  const api = audience === 'admin' ? DansshipAPI.subscriptionsAdmin : DansshipAPI.subscriptions;
  const daysMax = Math.max(subscription?.freeze_days_max_snapshot ?? 1, 1);
  const today = toColombiaDateKey(new Date());
  const planStart = subscription ? toColombiaDateKey(subscription.start_date) : today;
  const minStart = planStart > today ? planStart : today;
  const maxStart = subscription ? toColombiaDateKey(subscription.expiration_date) : today;
  const scheduled = subscription?.scheduled_freeze ?? null;

  const [view, setView] = useState<View>(mode);
  const [phase, setPhase] = useState<Phase>('form');
  const [start, setStart] = useState(minStart);
  const [days, setDays] = useState(Math.min(10, daysMax));
  const [terms, setTerms] = useState(false);
  const [preview, setPreview] = useState<SubscriptionFreezePreview | null>(null);
  const [resume, setResume] = useState<SubscriptionUnfreezePreview | null>(null);
  const [inlineError, setInlineError] = useState<string | null>(null);
  // The API's reason when it rejected the last confirm; cleared when the dates change.
  const [rejectedBlock, setRejectedBlock] = useState<FreezeBlock | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const tt = (key: string, options: Record<string, unknown> = {}) =>
    t(`subscriptions:freeze.${key}`, {
      context: audience === 'admin' ? 'admin' : undefined,
      name: personName || t('subscriptions:freeze.actor.student'),
      ...options,
    });
  const day = (value: string) => formatFreezeDay(value, locale);
  const longDay = (value: string) => formatFreezeLongDay(value, locale);
  const shortDay = (value: string) => formatFreezeShortDay(value, locale);

  useEffect(() => {
    if (!subscription) return;

    setView(mode);
    setPhase('form');
    setStart(minStart);
    setDays(Math.min(10, daysMax));
    setTerms(false);
    setPreview(null);
    setResume(null);
    setInlineError(null);
    setRejectedBlock(null);
    setOutcome(null);
    // Reset only when another plan or mode opens the dialog.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subscription?.id, mode]);

  const editing = view === 'edit';
  const formView = view === 'freeze' || editing;

  // Freeze form and the scheduled freeze's summary: the API computes the days, the return and the expiration.
  useEffect(() => {
    if (!subscription || phase !== 'form') return;

    const payload =
      view === 'scheduled' && scheduled
        ? { days: scheduled.days, start_date: scheduled.start_date }
        : formView
          ? { days, start_date: start }
          : null;

    if (!payload) return;

    let cancelled = false;

    void api.previewFreeze(subscription.id, payload, view !== 'freeze').then(result => {
      if (cancelled) return;

      if (!result.ok || !result.data) {
        setPreview(null);
        setInlineError(t('subscriptions:freeze.previewFailed'));

        return;
      }

      setInlineError(null);
      setPreview(result.data);
    });

    return () => {
      cancelled = true;
    };
    // `api` follows `audience`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audience, days, formView, reloadKey, scheduled, start, subscription, t, view]);

  useEffect(() => setRejectedBlock(null), [days, start]);

  useEffect(() => {
    if (!subscription || view !== 'unfreeze' || phase !== 'form') return;

    let cancelled = false;

    void api.previewUnfreeze(subscription.id).then(result => {
      if (cancelled) return;

      if (!result.ok || !result.data) {
        setInlineError(t('subscriptions:freeze.previewFailed'));

        return;
      }

      setInlineError(null);
      setResume(result.data);
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audience, phase, subscription, t, view]);

  if (!subscription) {
    return <Dialog open={false} />;
  }

  const busy = phase === 'processing';
  const block = (preview?.block ?? null) as FreezeBlock | null;
  const conflicts = block === 'bookings' ? (preview?.bookings ?? []) : [];
  const firstConflictDay = conflicts.length ? conflicts.map(item => toColombiaDateKey(item.starts_at)).sort()[0] : null;
  // Days that end before the first booking, so the student keeps it.
  const daysBeforeConflict = firstConflictDay ? freezeDaysBetween(start, firstConflictDay) : 0;
  const canAdjust = daysBeforeConflict >= 1 && daysBeforeConflict < days;
  const blockedView = view === 'freeze' && block !== null && BLOCKING_VIEW.has(block);
  const inlineBlock = block && block !== 'bookings' && !BLOCKING_VIEW.has(block) ? block : null;
  const startsToday = start === today;
  const remaining = subscription.remaining_classes ?? 0;

  const goBookings = () => {
    if (onGoBookings) {
      onGoBookings();
    } else {
      navigate(PageURLS.profile.bookings, { viewTransition: true });
    }

    onClose();
  };

  const finish = (next: Outcome) => {
    setOutcome(next);
    setPhase('success');
    onDone();
  };

  const fail = (code: string | null) => {
    if (isAlreadyResumed(code)) {
      onDone();
      onClose();

      return;
    }

    const rejected = freezeBlockFromErrorCode(code);

    setPhase('form');

    if (rejected === 'bookings') {
      // A booking appeared after the preview: load it again to list it.
      setReloadKey(key => key + 1);

      return;
    }

    if (rejected) {
      setRejectedBlock(rejected);

      return;
    }

    setPhase('error');
  };

  const errorCode = (error: unknown) => (error instanceof DansshipAPIError ? error.body.error_code : null);

  const saveDates = async () => {
    if (!preview) return;

    setPhase('processing');
    const payload = { days, start_date: start };
    const result = editing
      ? await api.rescheduleFreeze(subscription.id, payload)
      : await api.freeze(subscription.id, payload);

    if (!result.ok) {
      fail(errorCode(result.error));

      return;
    }

    if (startsToday) {
      finish({ kind: 'freeze', back: preview.return_date ?? start, expiration: preview.estimated_expiration });
    } else {
      finish({ kind: editing ? 'edit' : 'schedule', from: start, to: preview.last_day ?? start });
    }
  };

  const cancelScheduled = async () => {
    setPhase('processing');
    const result = await api.cancelScheduledFreeze(subscription.id);

    if (!result.ok) {
      fail(errorCode(result.error));

      return;
    }

    finish({ kind: 'cancel' });
  };

  const unfreeze = async () => {
    setPhase('processing');
    const result = await api.unfreeze(subscription.id);

    if (!result.ok) {
      fail(errorCode(result.error));

      return;
    }

    finish({ kind: 'unfreeze', expiration: result.data?.expiration_date ?? resume?.expiration_date ?? '' });
  };

  const retry = () => {
    setPhase('form');

    if (view === 'cancel') void cancelScheduled();
    else if (view === 'unfreeze') void unfreeze();
    else void saveDates();
  };

  const title =
    view === 'unfreeze'
      ? tt('titleUnfreeze')
      : view === 'scheduled' || view === 'cancel' || view === 'edit'
        ? tt('titleScheduled', { plan: subscription.plan_name_snapshot })
        : tt('titleFreeze', { plan: subscription.plan_name_snapshot });
  const subtitle =
    view === 'unfreeze'
      ? tt('unfreezeSubtitle', { plan: subscription.plan_name_snapshot })
      : tt('subtitle', { count: remaining, date: day(subscription.expiration_date) });

  const setDaysWithin = (value: number) => setDays(Math.max(1, Math.min(daysMax, value)));

  const successIcon =
    outcome?.kind === 'unfreeze' || outcome?.kind === 'cancel' ? (
      <LuCircleCheck className='size-7' aria-hidden />
    ) : outcome?.kind === 'freeze' ? (
      <LuSnowflake className='size-7' aria-hidden />
    ) : (
      <LuCalendarCheck className='size-7' aria-hidden />
    );
  const successTitle =
    outcome?.kind === 'freeze'
      ? tt('okFreezeTitle')
      : outcome?.kind === 'schedule'
        ? tt('okScheduleTitle')
        : outcome?.kind === 'edit'
          ? tt('okEditTitle')
          : outcome?.kind === 'cancel'
            ? tt('okCancelTitle')
            : tt('okUnfreezeTitle');
  const successText =
    outcome?.kind === 'freeze'
      ? tt('okFreeze', { back: longDay(outcome.back), date: outcome.expiration ? day(outcome.expiration) : '—' })
      : outcome?.kind === 'schedule' || outcome?.kind === 'edit'
        ? tt('okSchedule', { from: longDay(outcome.from), to: longDay(outcome.to) })
        : outcome?.kind === 'cancel'
          ? tt('okCancel')
          : outcome?.kind === 'unfreeze'
            ? tt('okUnfreeze', { date: outcome.expiration ? day(outcome.expiration) : '—' })
            : '';

  const range = (from: string, to: string | null) =>
    !to || from === to ? shortDay(from) : `${shortDay(from)} – ${shortDay(to)}`;

  return (
    <Dialog open={open} onOpenChange={next => !next && !busy && onClose()}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-xl'>
        {phase !== 'success' ? (
          <DialogHeader className='px-8 sm:pr-8 sm:pl-0'>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{subtitle}</DialogDescription>
          </DialogHeader>
        ) : (
          <DialogHeader className='items-center text-center sm:text-center'>
            <span className='grid size-14 place-items-center rounded-full bg-info/10 text-info'>{successIcon}</span>
            <DialogTitle>{successTitle}</DialogTitle>
            <DialogDescription>{successText}</DialogDescription>
          </DialogHeader>
        )}

        {phase === 'success' ? (
          <div className='flex justify-center'>
            <Button color='primary' variant='solid' type='button' onClick={onClose}>
              {tt('understood')}
            </Button>
          </div>
        ) : phase === 'error' ? (
          <div className='grid gap-4'>
            <div role='alert' className='grid gap-1 rounded-lg border border-alert-200 bg-alert-50 p-3 text-sm'>
              <strong>{view === 'unfreeze' ? tt('errUnfreezeTitle') : tt('errFreezeTitle')}</strong>
              <span>{view === 'unfreeze' ? tt('errUnfreeze') : tt('errFreeze')}</span>
            </div>
            <DialogFooter>
              <Button color='primary' variant='outlined' type='button' onClick={onClose}>
                {tt('close')}
              </Button>
              <Button color='primary' variant='solid' type='button' onClick={retry}>
                {tt('retry')}
              </Button>
            </DialogFooter>
          </div>
        ) : blockedView ? (
          <div className='grid gap-4'>
            <div role='status' className='grid gap-1.5 rounded-lg border border-info/35 bg-info/5 p-3 text-sm'>
              <strong>{tt('blockedTitle')}</strong>
              <span>{block === 'own_deadline_credits' ? tt('blockedOwnDeadline') : tt('blockedRecovery')}</span>
            </div>
            <DialogFooter>
              <Button color='primary' variant='solid' type='button' onClick={onClose}>
                {tt('understood')}
              </Button>
            </DialogFooter>
          </div>
        ) : formView ? (
          <div className='grid gap-4'>
            <div className='grid gap-4 sm:grid-cols-[1fr_auto]'>
              <div className='grid min-w-0 gap-1.5'>
                <Label htmlFor='freeze-start'>{tt('startLabel')}</Label>
                <Input
                  id='freeze-start'
                  type='date'
                  value={start}
                  min={minStart}
                  max={maxStart}
                  disabled={busy}
                  onChange={event => {
                    const value = event.target.value;

                    if (value && value >= minStart && value <= maxStart) setStart(value);
                  }}
                />
                <small className='text-xs text-muted-foreground'>
                  {minStart === today
                    ? tt('startHelpToday', { until: day(maxStart) })
                    : tt('startHelpFrom', { from: day(minStart), until: day(maxStart) })}
                </small>
              </div>
              <div className='grid gap-1.5'>
                <Label htmlFor='freeze-days'>{tt('daysLabel')}</Label>
                <div className='flex items-center gap-1.5'>
                  <Button
                    color='primary'
                    variant='outlined'
                    size='small'
                    type='button'
                    aria-label={tt('dayLess')}
                    disabled={busy || days <= 1}
                    onClick={() => setDaysWithin(days - 1)}
                  >
                    <LuMinus aria-hidden />
                  </Button>
                  <Input
                    id='freeze-days'
                    type='number'
                    inputMode='numeric'
                    min={1}
                    max={daysMax}
                    value={days}
                    disabled={busy}
                    className='w-16 px-1 text-center'
                    onChange={event => {
                      const value = Number.parseInt(event.target.value, 10);

                      if (!Number.isNaN(value)) setDaysWithin(value);
                    }}
                  />
                  <Button
                    color='primary'
                    variant='outlined'
                    size='small'
                    type='button'
                    aria-label={tt('dayMore')}
                    disabled={busy || days >= daysMax}
                    onClick={() => setDaysWithin(days + 1)}
                  >
                    <LuPlus aria-hidden />
                  </Button>
                </div>
                <small className='text-xs text-muted-foreground'>{tt('daysHelp', { count: daysMax })}</small>
              </div>
            </div>

            <div className='rounded-xl border border-gray-200 px-3.5 py-1.5'>
              <SummaryRow
                label={tt('rangeLabel')}
                value={preview ? range(preview.start_date, preview.last_day) : '—'}
              />
              <SummaryRow label={tt('backLabel')} value={preview?.return_date ? shortDay(preview.return_date) : '—'} />
              <SummaryRow
                label={tt('expLabel')}
                value={preview?.estimated_expiration ? day(preview.estimated_expiration) : '—'}
              />
            </div>

            {conflicts.length > 0 ? (
              <div role='alert' className='grid gap-2 rounded-lg border border-alert-200 bg-alert-50 p-3 text-sm'>
                <strong>{tt('conflictTitle')}</strong>
                <ul className='m-0 grid list-none gap-2 p-0'>
                  {conflicts.map(item => {
                    const classDay = toColombiaDateKey(item.starts_at);
                    const when = `${longDay(classDay)} · ${format(parseISO(item.starts_at), 'h:mm a', { locale })}`;

                    return (
                      <li key={item.booking_id} className='grid gap-1 rounded-md bg-white/70 px-3 py-2'>
                        <span className='flex flex-wrap items-center gap-1.5'>
                          <span className='font-semibold'>{item.class_name}</span>
                          <Badge variant='outlineTertiary' size='small'>
                            {item.for_someone_else ? tt('bookingFor', { name: item.attendee_name }) : tt('ownBooking')}
                          </Badge>
                        </span>
                        <span className='text-gray-700'>{classDay === today ? tt('todayPrefix', { when }) : when}</span>
                        {item.loses_credit ? (
                          <span className='font-semibold text-alert-700'>{tt('lateWarn')}</span>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
                <span>{tt('conflictHelp')}</span>
                {conflicts.some(item => item.is_lent) ? <span>{tt('conflictLentHelp')}</span> : null}
                <div className='flex flex-wrap gap-2'>
                  {canAdjust ? (
                    <Button
                      color='primary'
                      variant='outlined'
                      size='small'
                      type='button'
                      onClick={() => setDaysWithin(daysBeforeConflict)}
                    >
                      {tt('adjustDays')}
                    </Button>
                  ) : null}
                  {audience === 'student' || onGoBookings ? (
                    <Button color='primary' variant='text' size='small' type='button' onClick={goBookings}>
                      {tt('goBookings')}
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}

            <p className='m-0 text-sm text-muted-foreground'>
              {startsToday ? tt('noteToday') : tt('noteScheduled', { date: day(shiftFreezeDay(start, -1)) })}
            </p>

            {(inlineBlock ?? rejectedBlock) ? (
              <p className='m-0 text-sm text-alert-600'>
                {t(`subscriptions:freeze.block.${inlineBlock ?? rejectedBlock}`)}
              </p>
            ) : null}
            {inlineError ? <p className='m-0 text-sm text-alert-600'>{inlineError}</p> : null}

            {!editing ? (
              <div className='flex items-start gap-2.5 text-sm'>
                <Checkbox
                  id='freeze-terms'
                  checked={terms}
                  disabled={busy}
                  onCheckedChange={value => setTerms(value === true)}
                  className='mt-0.5'
                />
                <Label htmlFor='freeze-terms' className='text-sm font-normal leading-snug'>
                  {/* A plain span: the Label is a flex row and would split the sentence around the link. */}
                  <span>
                    <Trans
                      i18nKey={audience === 'admin' ? 'subscriptions:freeze.terms_admin' : 'subscriptions:freeze.terms'}
                      values={{ name: personName || t('subscriptions:freeze.actor.student') }}
                      components={{
                        LinkTerms: (
                          <a
                            target='_blank'
                            rel='noreferrer'
                            href={PageURLS.legalSubscriptionFreezeTerms}
                            className='font-semibold text-primary underline-offset-4 hover:underline'
                          />
                        ),
                      }}
                    />
                  </span>
                </Label>
              </div>
            ) : null}

            <DialogFooter>
              <Button
                color='primary'
                variant='outlined'
                type='button'
                disabled={busy}
                onClick={() => (editing ? setView('scheduled') : onClose())}
              >
                {editing ? tt('formBack') : tt('formCancel')}
              </Button>
              <Button
                color='primary'
                variant='solid'
                type='button'
                isLoading={busy}
                disabled={
                  busy ||
                  !preview?.can_confirm ||
                  Boolean(inlineError) ||
                  Boolean(rejectedBlock) ||
                  (!editing && !terms)
                }
                onClick={() => void saveDates()}
              >
                {busy
                  ? tt('saving')
                  : editing
                    ? tt('confirmEdit')
                    : startsToday
                      ? tt('confirmToday')
                      : tt('confirmSchedule')}
              </Button>
            </DialogFooter>
          </div>
        ) : view === 'scheduled' && scheduled ? (
          <div className='grid gap-4'>
            <div className='rounded-xl border border-gray-200 px-3.5 py-1.5'>
              <SummaryRow label={tt('rangeLabel')} value={range(scheduled.start_date, scheduled.last_day)} />
              <SummaryRow label={tt('backLabel')} value={shortDay(scheduled.return_date)} />
              <SummaryRow
                label={tt('expLabel')}
                value={preview?.estimated_expiration ? day(preview.estimated_expiration) : '—'}
              />
            </div>
            <p className='m-0 text-sm text-muted-foreground'>
              {tt('scheduledNote', { date: day(shiftFreezeDay(scheduled.start_date, -1)) })}
            </p>
            {/* One row on desktop (compact text button); stacked full width on a phone, main action on top. */}
            <div className='flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between'>
              <Button className='px-2' color='alert' variant='text' type='button' onClick={() => setView('cancel')}>
                {tt('cancelScheduled')}
              </Button>
              <span className='flex flex-col-reverse gap-2 sm:flex-row'>
                <Button
                  color='primary'
                  variant='outlined'
                  type='button'
                  onClick={() => {
                    setStart(scheduled.start_date);
                    setDays(Math.min(scheduled.days, daysMax));
                    setPreview(null);
                    setView('edit');
                  }}
                >
                  {tt('changeDates')}
                </Button>
                <Button color='primary' variant='solid' type='button' onClick={onClose}>
                  {tt('done')}
                </Button>
              </span>
            </div>
          </div>
        ) : view === 'cancel' ? (
          <div className='grid gap-4'>
            <p className='m-0 text-sm'>{tt('cancelText')}</p>
            {inlineError || rejectedBlock ? (
              <p className='m-0 text-sm text-alert-600'>
                {inlineError ?? t(`subscriptions:freeze.block.${rejectedBlock}`)}
              </p>
            ) : null}
            <DialogFooter>
              <Button
                color='primary'
                variant='outlined'
                type='button'
                disabled={busy}
                onClick={() => setView('scheduled')}
              >
                {tt('keepScheduled')}
              </Button>
              <Button
                color='alert'
                variant='solid'
                type='button'
                isLoading={busy}
                disabled={busy}
                onClick={() => void cancelScheduled()}
              >
                {busy ? tt('cancelling') : tt('cancelScheduled')}
              </Button>
            </DialogFooter>
          </div>
        ) : view === 'unfreeze' ? (
          <div className='grid gap-4'>
            <div className='grid grid-cols-2 gap-3'>
              <div className='grid gap-0.5 rounded-xl border border-gray-200 p-3'>
                <span className='text-sm text-muted-foreground'>{tt('classesLabel')}</span>
                <b className='text-2xl'>{remaining}</b>
                <small className='text-xs text-muted-foreground'>{tt('classesHelp')}</small>
              </div>
              <div className='grid gap-0.5 rounded-xl border border-gray-200 p-3'>
                <span className='text-sm text-muted-foreground'>{tt('expLabel')}</span>
                <b className='text-lg'>{resume ? day(resume.expiration_date) : '—'}</b>
                <small className='text-xs text-muted-foreground'>
                  {resume
                    ? resume.recognized_days === 0
                      ? tt('unfreezeSameDay')
                      : tt('unfreezeAdded', { count: resume.recognized_days })
                    : ''}
                </small>
              </div>
            </div>
            {resume ? (
              <p className='m-0 text-sm text-muted-foreground'>
                {resume.freezes_remaining > 0
                  ? tt('freezesLeft', { count: resume.freezes_remaining })
                  : tt('noFreezesLeft')}
              </p>
            ) : null}
            {inlineError || rejectedBlock ? (
              <p className='m-0 text-sm text-alert-600'>
                {inlineError ?? t(`subscriptions:freeze.block.${rejectedBlock}`)}
              </p>
            ) : null}
            <DialogFooter>
              <Button color='primary' variant='outlined' type='button' disabled={busy} onClick={onClose}>
                {tt('keepFrozen')}
              </Button>
              <Button
                color='primary'
                variant='solid'
                type='button'
                isLoading={busy}
                disabled={busy || !resume}
                onClick={() => void unfreeze()}
              >
                {busy ? tt('unfreezing') : tt('backNow')}
              </Button>
            </DialogFooter>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
