import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuChevronLeft, LuChevronRight, LuMic, LuInfo } from 'react-icons/lu';
import { Link } from 'react-router';

import { SpinnerLoader } from '@components/loaders';
import { DansshipAPI, answerText, clockLabel, tabletRows, type ScheduleItem } from '@core/api';
import { PageURLS } from '@core/constants';
import { cn } from '@helpers';
import { usePromise } from '@hooks';

type Translate = (key: string, options?: Record<string, unknown>) => string;

/**
 * Which row is on stage lives only in this browser (ADR-064 addenda 2026-12-06), never saved: the row's id, so a
 * reload after the order changed keeps the same row.
 */
function stageKey(eventId: string) {
  return `dansship.schedule-stage.${eventId}`;
}

/** Keeps the screen on while the view is open, when the browser allows it. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let closed = false;
    const request = async () => {
      try {
        lock = (await navigator.wakeLock?.request('screen')) ?? null;

        if (closed) void lock?.release();
      } catch {
        lock = null;
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void request();
    };

    void request();
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release();
    };
  }, []);
}

function itemTitle(item: ScheduleItem, t: Translate): string {
  return item.act ? (item.act.title ?? t('eventos:schedule.untitledAct')) : (item.title ?? '');
}

function itemSubtitle(item: ScheduleItem, t: Translate): string {
  if (!item.act) return t('eventos:schedule.breakRow');

  const details = item.act.list_answers
    .map(answer => answer.admin_copy ?? answerText(answer.value, t))
    .filter(text => text !== '—' && text !== item.act?.title);

  return [item.act.performer_name, ...details, item.act.has_track ? '' : t('eventos:schedule.noTrack')]
    .filter(Boolean)
    .join(' · ');
}

function StageNumber({ item, size = 'regular' }: { item: ScheduleItem; size?: 'regular' | 'big' }) {
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center font-title font-bold',
        size === 'big' ? 'size-[68px] rounded-2xl text-[32px]' : 'size-12 rounded-xl text-[22px]',
        item.act ? 'bg-primary text-primary-foreground' : 'bg-secondary text-primary',
      )}
    >
      {item.act ? item.position : <LuMic className={size === 'big' ? 'size-8' : 'size-6'} aria-hidden />}
    </span>
  );
}

const LABEL = 'm-0 text-[13px] font-bold tracking-[0.1em] text-primary uppercase';

/**
 * «Ver en tablet» (ADR-064 addenda 2026-12-06): the running order on the coordinator's tablet (iPad Mini), held by an
 * admin, instead of a printed list. Portrait: «En escena» (the current row in large type with every answer of the act,
 * and who follows) or «Lista»; landscape shows both. Big «Anterior» / «Siguiente» buttons walk every row but the acts
 * no longer approved. Reads the saved schedule once.
 */
export function EventScheduleTablet({ eventId }: { eventId: string }) {
  const { t } = useTranslation();
  const { response: eventResponse } = usePromise(() => DansshipAPI.eventosAdmin.getEvent(eventId), true, [eventId]);
  const { response, isLoading } = usePromise(() => DansshipAPI.participationAdmin.getSchedule(eventId), true, [
    eventId,
  ]);
  const rows = useMemo(() => (response?.ok && response.data ? tabletRows(response.data) : []), [response]);
  const [stageId, setStageId] = useState(() => window.localStorage.getItem(stageKey(eventId)));
  const [mode, setMode] = useState<'now' | 'list'>('now');

  useWakeLock();

  const current = Math.max(
    0,
    rows.findIndex(item => item.id === stageId),
  );

  useEffect(() => {
    // Written only once the rows are there: a failed load keeps the row the tablet was on.
    if (rows[current]) window.localStorage.setItem(stageKey(eventId), rows[current].id);
  }, [current, eventId, rows]);

  const now = rows[current];
  const next = rows[current + 1];
  const isLast = rows.length > 0 && current >= rows.length - 1;
  const go = (index: number) => setStageId(rows[Math.max(0, Math.min(rows.length - 1, index))]?.id ?? null);
  const exitTo = `${PageURLS.admin.eventoEdit(eventId)}?tab=schedule`;

  return (
    <div className='fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-background font-main text-foreground'>
      <header className='sticky top-0 z-10 grid grid-cols-[auto_1fr_auto] items-center gap-3 border-b border-border bg-white px-5 py-2.5'>
        <Link to={exitTo} viewTransition className='min-h-11 content-center text-base font-semibold text-primary'>
          {t('eventos:schedule.tabletView.exit')}
        </Link>
        <div className='grid min-w-0 gap-0.5 text-center'>
          <p className='m-0 truncate text-[17px] font-bold'>{eventResponse?.data?.name ?? ''}</p>
          {rows.length > 0 ? (
            <p className='m-0 text-sm text-muted-foreground'>
              {t('eventos:schedule.tabletView.step', { current: current + 1, total: rows.length })}
            </p>
          ) : null}
        </div>
        <div
          className='flex gap-1 rounded-xl bg-secondary p-1 lg:invisible'
          role='group'
          aria-label={t('eventos:schedule.tabletView.viewGroup')}
        >
          {(['now', 'list'] as const).map(option => (
            <button
              key={option}
              type='button'
              aria-pressed={mode === option}
              className={cn(
                'min-h-11 rounded-[9px] px-4 text-[15px] font-semibold',
                mode === option ? 'bg-white text-primary shadow-sm' : 'text-foreground',
              )}
              onClick={() => setMode(option)}
            >
              {t(`eventos:schedule.tabletView.${option}`)}
            </button>
          ))}
        </div>
      </header>
      {isLoading || response === null ? (
        <div className='flex-1 py-20'>
          <SpinnerLoader />
        </div>
      ) : !response.ok ? (
        <p className='m-0 flex-1 p-8 text-center text-lg text-muted-foreground'>
          {t('eventos:schedule.tabletView.loadFailed')}
        </p>
      ) : !now ? (
        <p className='m-0 flex-1 p-8 text-center text-lg text-muted-foreground'>
          {t('eventos:schedule.tabletView.empty')}
        </p>
      ) : (
        <div className='grid flex-1 items-start gap-5 p-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]'>
          <section
            className={cn('grid min-w-0 content-start gap-4', mode === 'list' ? '' : 'max-lg:hidden')}
            aria-label={t('eventos:schedule.tabletView.fullList')}
          >
            <p className={LABEL}>{t('eventos:schedule.tabletView.listTitle')}</p>
            <ol className='m-0 grid list-none gap-2 p-0'>
              {rows.map((item, index) => (
                <li key={item.id}>
                  <button
                    type='button'
                    aria-current={index === current ? 'step' : undefined}
                    className={cn(
                      'flex min-h-[72px] w-full items-center gap-3.5 rounded-[14px] border px-4 py-3 text-left',
                      index === current ? 'border-2 border-primary bg-primary/5' : 'border-border',
                      index !== current && (item.act ? 'bg-white' : 'bg-[#f6f6f6]'),
                    )}
                    onClick={() => {
                      go(index);
                      setMode('now');
                    }}
                  >
                    <StageNumber item={item} />
                    <span className='grid min-w-0 gap-0.5'>
                      <span
                        className={cn('text-lg leading-snug font-semibold', index < current && 'text-muted-foreground')}
                      >
                        {itemTitle(item, t)}
                      </span>
                      <span className='text-[15px] leading-snug text-muted-foreground'>{itemSubtitle(item, t)}</span>
                    </span>
                    <span className='ml-auto shrink-0 text-base font-semibold text-muted-foreground'>
                      {clockLabel(item.approx_time)}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </section>
          <section
            className={cn('grid min-w-0 content-start gap-4', mode === 'now' ? '' : 'max-lg:hidden')}
            aria-label={t('eventos:schedule.tabletView.now')}
          >
            <article className='grid gap-4 rounded-[20px] border-2 border-primary bg-white p-6'>
              <div className='flex items-center justify-between gap-3'>
                <p className={LABEL}>{t('eventos:schedule.tabletView.now')}</p>
                <p className='m-0 text-base font-semibold text-muted-foreground'>{clockLabel(now.approx_time)}</p>
              </div>
              <div className='flex items-start gap-4'>
                <StageNumber item={now} size='big' />
                <div className='grid min-w-0 gap-1.5'>
                  <h2 className='m-0 font-title text-4xl leading-tight break-words'>{itemTitle(now, t)}</h2>
                  <p className='m-0 text-xl'>{now.act ? now.act.performer_name : t('eventos:schedule.breakRow')}</p>
                </div>
              </div>
              {now.act && !now.act.has_track ? (
                <div className='flex flex-wrap gap-2'>
                  <span className='inline-flex min-h-9 items-center rounded-full border border-[#f1b5ae] bg-[#fdecea] px-3.5 text-base font-bold text-[#a1251b]'>
                    {t('eventos:schedule.noTrack')}
                  </span>
                </div>
              ) : null}
              {now.act ? (
                <dl className='m-0'>
                  {now.act.members.length > 0 ? (
                    <div className='grid gap-1 border-t border-[#eee] py-3'>
                      <dt className='text-sm font-semibold text-muted-foreground'>
                        {t('eventos:schedule.tabletView.members')}
                      </dt>
                      <dd className='m-0 text-[19px] leading-normal'>
                        {now.act.members.map(member => member.name).join(', ')}
                      </dd>
                    </div>
                  ) : null}
                  {now.act.answers.map(answer => (
                    <div key={answer.key} className='grid gap-1 border-t border-[#eee] py-3'>
                      <dt className='text-sm font-semibold text-muted-foreground'>{answer.label}</dt>
                      <dd className='m-0 text-[19px] leading-normal break-words whitespace-pre-line'>
                        {answer.admin_copy ?? answerText(answer.value, t)}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </article>
            {next ? (
              <article className='grid gap-2.5 rounded-2xl border border-border bg-white px-5.5 py-4.5'>
                <p className={cn(LABEL, 'text-muted-foreground')}>{t('eventos:schedule.tabletView.next')}</p>
                <div className='flex items-center gap-3.5'>
                  <StageNumber item={next} />
                  <div className='grid min-w-0 gap-0.5'>
                    <h3 className='m-0 text-[22px] leading-tight font-bold'>{itemTitle(next, t)}</h3>
                    <p className='m-0 text-[15px] text-muted-foreground'>{itemSubtitle(next, t)}</p>
                  </div>
                </div>
              </article>
            ) : null}
            {isLast ? (
              <p className='m-0 flex items-center gap-2 rounded-xl bg-secondary px-3 py-2 text-base'>
                <LuInfo className='size-4 shrink-0' aria-hidden />
                {t('eventos:schedule.tabletView.last')}
              </p>
            ) : null}
          </section>
        </div>
      )}
      {now ? (
        <nav
          className='sticky bottom-0 z-10 flex gap-3 border-t border-border bg-white px-5 pt-3 pb-[max(18px,env(safe-area-inset-bottom))]'
          aria-label={t('eventos:schedule.tabletView.advance')}
        >
          <button
            type='button'
            disabled={current === 0}
            className='inline-flex min-h-[60px] items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-primary bg-white px-6 text-lg font-bold text-primary disabled:opacity-40'
            onClick={() => go(current - 1)}
          >
            <LuChevronLeft className='size-5' aria-hidden />
            {t('eventos:schedule.tabletView.prev')}
          </button>
          <button
            type='button'
            disabled={isLast}
            className='inline-flex min-h-[60px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-primary px-6 text-lg font-bold text-primary-foreground disabled:opacity-40'
            onClick={() => go(current + 1)}
          >
            {t('eventos:schedule.tabletView.nextButton')}
            <LuChevronRight className='size-5' aria-hidden />
          </button>
        </nav>
      ) : null}
    </div>
  );
}
