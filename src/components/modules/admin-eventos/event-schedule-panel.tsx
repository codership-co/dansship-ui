import { Button } from 'polpo/components';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  LuChevronDown,
  LuChevronUp,
  LuCopy,
  LuDownload,
  LuMic,
  LuPlus,
  LuTablet,
  LuTriangleAlert,
  LuX,
} from 'react-icons/lu';
import { Link } from 'react-router';
import { toast } from 'sonner';

import { zipFiles } from './download-answer-files';
import { InfoTooltip } from './editor-field';

import { Badge, Input } from '@components/ui';
import {
  DansshipAPI,
  answerText,
  bogotaDayLabel,
  draftActRow,
  draftBreakRow,
  draftFromSchedule,
  draftPositions,
  firstUntitledRow,
  participationErrorMessage,
  scheduleCopyText,
  stageLabel,
  toSavePayload,
  unplacedActs,
  type EventSchedule,
  type ScheduleAct,
  type ScheduleDraftRow,
  type ScheduleWarning,
} from '@core/api';
import { saveBlobAs } from '@core/api/common/download-csv';
import { PageURLS } from '@core/constants';
import { cn } from '@helpers';
import { useScheduleProgress } from '@hooks';

type Translate = (key: string, options?: Record<string, unknown>) => string;

interface EventSchedulePanelProps {
  eventId: string;
  eventName: string;
  eventSlug: string;
  eventStartsAt: string | null;
  /** The tab is open: the schedule reloads (unless there are unsaved changes) to pick up new approvals. */
  active: boolean;
}

const CARD = 'grid gap-3 rounded-[14px] border border-border bg-white p-4';
const STAGE_BADGE = { on_stage: 'default', done: 'outlineActive', skipped: 'outlineTertiary' } as const;
const ICON_BUTTON =
  'grid size-11 shrink-0 place-items-center rounded-lg border border-border bg-white text-primary disabled:cursor-default disabled:opacity-35';

/** The act's per-act answers shown in the admin list, without its own name (e.g. type and duration). */
function actDetails(act: ScheduleAct, t: Translate): Array<string> {
  return act.list_answers
    .map(answer => answer.admin_copy ?? answerText(answer.value, t))
    .filter(text => text !== '—' && text !== act.title);
}

function actWho(act: ScheduleAct, t: Translate): string {
  return act.members.length > 0
    ? `${act.performer_name} · ${t('eventos:schedule.membersCount', { count: act.members.length })}`
    : act.performer_name;
}

function warningText(warning: ScheduleWarning, schedule: EventSchedule, t: Translate): string {
  if (warning.code === 'act_not_approved') {
    return t('eventos:schedule.warnings.act_not_approved', {
      title: warning.act_title ?? t('eventos:schedule.untitledAct'),
    });
  }

  const [firstTitle, secondTitle] = warning.item_ids.map(
    id => schedule.items.find(item => item.id === id)?.act?.title ?? t('eventos:schedule.untitledAct'),
  );

  return t('eventos:schedule.warnings.consecutive_person', {
    name: warning.person_name ?? '',
    first: warning.positions[0],
    second: warning.positions[1],
    firstTitle,
    secondTitle,
  });
}

/**
 * «Cronograma» (ADR-064 addenda 2026-12-06): the admin orders the approved acts, adds rows that are not acts
 * (welcome, break, raffle) and an optional time, saves and publishes. Positions, warnings and who sees what come
 * from the API; while editing, the positions are only previewed. Copy for social media, the music in order and the
 * tablet view read the saved schedule. «En dónde vamos» shows where the show is (moved from the tablet, saved and seen
 * by every admin) and lets the admin reset it.
 */
export function EventSchedulePanel({ eventId, eventName, eventSlug, eventStartsAt, active }: EventSchedulePanelProps) {
  const { t } = useTranslation();
  const [schedule, setSchedule] = useState<EventSchedule | null>(null);
  const [rows, setRows] = useState<Array<ScheduleDraftRow>>([]);
  const [dirty, setDirty] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<'save' | 'publish' | 'unpublish' | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [music, setMusic] = useState<{ done: number; total: number } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const dirtyRef = useRef(dirty);

  dirtyRef.current = dirty;

  const apply = useCallback((data: EventSchedule) => {
    setSchedule(data);
    setRows(draftFromSchedule(data));
    setDirty(false);
  }, []);

  const load = useCallback(async () => {
    const { ok, data } = await DansshipAPI.participationAdmin.getSchedule(eventId);

    setFailed(!ok || !data);

    if (!ok || !data) return;

    // A reload that lands after the admin started editing keeps the edits.
    if (dirtyRef.current) setSchedule(data);
    else apply(data);
  }, [apply, eventId]);

  useEffect(() => {
    if (active && !dirtyRef.current) void load();
  }, [active, load]);

  // Polls only while the tab is open; a new order from another screen reloads (keeping unsaved edits).
  const progressState = useScheduleProgress({ eventId, schedule: active ? schedule : null, onOrderChanged: load });

  const onReset = async () => {
    const result = await progressState.reset();

    setConfirmReset(false);

    if (result.ok) toast.success(t('eventos:schedule.progress.resetDone'));
    else toast.error(participationErrorMessage(result.error, t, 'eventos:schedule.progress.resetFailed'));
  };

  const edit = (change: (draft: Array<ScheduleDraftRow>) => Array<ScheduleDraftRow>) => {
    setRows(current => change([...current]));
    setDirty(true);
    setCopied(null);
  };

  const move = (index: number, step: number) =>
    edit(draft => {
      const target = index + step;

      [draft[index], draft[target]] = [draft[target], draft[index]];

      return draft;
    });

  const update = (index: number, patch: Partial<ScheduleDraftRow>) =>
    edit(draft => draft.map((row, position) => (position === index ? { ...row, ...patch } : row)));

  const save = async (): Promise<EventSchedule | null> => {
    if (firstUntitledRow(rows) >= 0) {
      toast.error(t('eventos:schedule.untitledRow'));

      return null;
    }

    const { ok, data, error } = await DansshipAPI.participationAdmin.saveSchedule(eventId, toSavePayload(rows));

    if (!ok || !data) {
      toast.error(participationErrorMessage(error, t, 'eventos:schedule.saveFailed'));

      return null;
    }

    apply(data);

    return data;
  };

  const onSave = async () => {
    setBusy('save');
    try {
      const saved = await save();

      if (saved) toast.success(saved.published ? t('eventos:schedule.savedPublished') : t('eventos:schedule.saved'));
    } finally {
      setBusy(null);
    }
  };

  const setPublished = async (published: boolean) => {
    setBusy(published ? 'publish' : 'unpublish');
    try {
      // «Publicar» publishes what is on screen: unsaved changes are saved first.
      if (published && dirty && !(await save())) return;

      const { ok, data, error } = await DansshipAPI.participationAdmin.setSchedulePublished(eventId, published);

      if (!ok || !data) {
        toast.error(participationErrorMessage(error, t, 'eventos:schedule.publishFailed'));

        return;
      }

      if (dirtyRef.current) setSchedule(data);
      else apply(data);

      toast.success(published ? t('eventos:schedule.publishedToast') : t('eventos:schedule.unpublishedToast'));
    } finally {
      setBusy(null);
    }
  };

  const copy = async () => {
    if (!schedule) return;

    const heading = [eventName, bogotaDayLabel(eventStartsAt)].filter(Boolean).join(' · ');
    const text = scheduleCopyText(heading, schedule, t);

    setCopied(text);
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('eventos:schedule.copiedToast'));
    } catch {
      toast.error(t('eventos:schedule.copyFailed'));
    }
  };

  const downloadMusic = async () => {
    const { ok, data } = await DansshipAPI.participationAdmin.getScheduleMusic(eventId);

    if (!ok || !data) {
      toast.error(t('eventos:schedule.musicFailed'));

      return;
    }

    const missing = data.missing.length
      ? t('eventos:schedule.musicMissing', {
          titles: data.missing
            .map(item => `${item.position}. ${item.title ?? t('eventos:schedule.untitledAct')}`)
            .join(', '),
        })
      : '';

    if (data.items.length === 0) {
      toast.info([t('eventos:schedule.musicEmpty'), missing].filter(Boolean).join(' '));

      return;
    }

    setMusic({ done: 0, total: data.items.length });
    try {
      const zipped = await zipFiles(data.items, done => setMusic({ done, total: data.items.length }));

      saveBlobAs(zipped, t('eventos:schedule.musicFile', { slug: eventSlug }));
      toast.success([t('eventos:schedule.musicDone', { count: data.items.length }), missing].filter(Boolean).join(' '));
    } catch {
      toast.error(t('eventos:schedule.musicFailed'));
    } finally {
      setMusic(null);
    }
  };

  if (!schedule) {
    return failed ? (
      <div className='grid justify-items-center gap-3 rounded-xl border border-dashed border-border p-6 text-center'>
        <p className='m-0 text-sm text-muted-foreground'>{t('eventos:schedule.loadFailed')}</p>
        <Button type='button' variant='outlined' color='primary' size='small' onClick={() => void load()}>
          {t('eventos:schedule.retry')}
        </Button>
      </div>
    ) : null;
  }

  // Saved: the API's positions and counts. While editing: a preview of the new order.
  const positions = dirty ? draftPositions(rows) : schedule.items.map(item => item.position);
  const placedActs = rows.filter((row, index) => row.act && positions[index] !== null);
  const counts = dirty
    ? {
        acts: placedActs.length,
        breaks: rows.filter(row => !row.act).length,
        without_track: placedActs.filter(row => !row.act?.has_track).length,
      }
    : schedule.counts;
  const unplaced = unplacedActs(schedule, rows);
  const countText = [
    t('eventos:schedule.countJoin', {
      acts: t('eventos:schedule.countActs', { count: counts.acts }),
      breaks: t('eventos:schedule.countBreaks', { count: counts.breaks }),
    }),
    counts.without_track ? t('eventos:schedule.countNoTrack', { count: counts.without_track }) : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const savedFirst = dirty ? t('eventos:schedule.saveFirst') : undefined;
  const rowName = (row: ScheduleDraftRow) =>
    (row.act ? row.act.title : row.title.trim()) || t('eventos:schedule.rowFallback');
  const progress = progressState.progress ?? schedule.progress;
  const stages = new Map(progress.items.map(item => [item.item_id, item.stage]));
  const onStage = schedule.items.find(item => item.id === progress.on_stage_item_id);
  const started = onStage !== undefined || progress.counts.done + progress.counts.skipped > 0;
  const progressText = [
    t('eventos:schedule.progress.count', { done: progress.counts.done, total: progress.counts.total }),
    progress.counts.skipped ? t('eventos:schedule.progress.countSkipped', { count: progress.counts.skipped }) : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className='grid gap-4'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div className='grid min-w-0 flex-[1_1_320px] gap-1.5'>
          <div className='flex flex-wrap items-center gap-2'>
            <Badge variant={schedule.published ? 'default' : 'outline'}>
              {schedule.published ? t('eventos:schedule.published') : t('eventos:schedule.unpublished')}
            </Badge>
            {schedule.published ? null : <InfoTooltip content={t('eventos:schedule.hintUnpublished')} />}
            {dirty ? (
              <span className='text-[13px] font-semibold text-primary'>{t('eventos:schedule.dirty')}</span>
            ) : null}
          </div>
        </div>
        <div className='flex flex-wrap gap-2'>
          <Button
            type='button'
            variant='solid'
            color='primary'
            disabled={!dirty || busy !== null}
            isLoading={busy === 'save'}
            onClick={() => void onSave()}
          >
            {t('eventos:schedule.save')}
          </Button>
          {schedule.published ? (
            <Button
              type='button'
              variant='outlined'
              color='alert'
              disabled={busy !== null}
              isLoading={busy === 'unpublish'}
              onClick={() => void setPublished(false)}
            >
              {t('eventos:schedule.unpublish')}
            </Button>
          ) : (
            <Button
              type='button'
              variant='outlined'
              color='primary'
              disabled={busy !== null}
              isLoading={busy === 'publish'}
              onClick={() => void setPublished(true)}
            >
              {t('eventos:schedule.publish')}
            </Button>
          )}
        </div>
      </div>
      <div className='flex flex-wrap gap-2'>
        {dirty ? (
          <Button type='button' variant='outlined' color='primary' size='small' disabled title={savedFirst}>
            <LuTablet className='size-4' aria-hidden />
            {t('eventos:schedule.tablet')}
          </Button>
        ) : (
          <Link to={PageURLS.admin.eventoSchedule(eventId)} viewTransition>
            <Button type='button' variant='outlined' color='primary' size='small'>
              <LuTablet className='size-4' aria-hidden />
              {t('eventos:schedule.tablet')}
            </Button>
          </Link>
        )}
        <Button
          type='button'
          variant='outlined'
          color='primary'
          size='small'
          disabled={dirty || music !== null}
          isLoading={music !== null}
          title={savedFirst}
          onClick={() => void downloadMusic()}
        >
          <LuDownload className='size-4' aria-hidden />
          {t('eventos:schedule.music')}
        </Button>
        <Button
          type='button'
          variant='outlined'
          color='primary'
          size='small'
          disabled={dirty}
          title={savedFirst}
          onClick={() => void copy()}
        >
          <LuCopy className='size-4' aria-hidden />
          {t('eventos:schedule.copy')}
        </Button>
      </div>
      {dirty ? <p className='-mt-2 mb-0 text-sm text-muted-foreground'>{t('eventos:schedule.saveFirstHint')}</p> : null}
      {music ? (
        <p className='m-0 text-sm text-muted-foreground' role='status'>
          {t('eventos:schedule.musicProgress', music)}
        </p>
      ) : null}
      {schedule.items.length > 0 ? (
        <section className={CARD} aria-label={t('eventos:schedule.progress.title')}>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <h3 className='m-0 flex items-center gap-1.5 text-base font-semibold'>
              {t('eventos:schedule.progress.title')}
              <InfoTooltip content={t('eventos:schedule.progress.hint')} />
            </h3>
            <Button
              type='button'
              variant='text'
              color='alert'
              size='small'
              disabled={!started || progressState.busy}
              onClick={() => setConfirmReset(true)}
            >
              {t('eventos:schedule.progress.reset')}
            </Button>
          </div>
          <div className='flex items-center gap-3'>
            <span
              className={cn(
                'grid size-11 shrink-0 place-items-center rounded-xl font-title text-lg font-bold',
                onStage?.act ? 'bg-primary text-primary-foreground' : 'bg-secondary text-primary',
              )}
              aria-hidden
            >
              {onStage?.act ? onStage.position : <LuMic className='size-5' />}
            </span>
            <div className='grid min-w-0 gap-0.5'>
              <p className='m-0 text-[15px] font-semibold break-words'>
                {onStage
                  ? t('eventos:schedule.progress.onStage', {
                      title: onStage.act
                        ? (onStage.act.title ?? t('eventos:schedule.untitledAct'))
                        : (onStage.title ?? ''),
                    })
                  : started
                    ? t('eventos:schedule.progress.ended')
                    : t('eventos:schedule.progress.notStarted')}
              </p>
              <p className='m-0 text-sm text-muted-foreground'>{progressText}</p>
            </div>
          </div>
          {confirmReset ? (
            <div className='flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/5 px-3 py-2'>
              <p className='m-0 text-sm'>{t('eventos:schedule.progress.resetConfirm')}</p>
              <div className='flex gap-2'>
                <Button
                  type='button'
                  variant='outlined'
                  color='primary'
                  size='small'
                  onClick={() => setConfirmReset(false)}
                >
                  {t('eventos:schedule.progress.cancel')}
                </Button>
                <Button
                  type='button'
                  variant='solid'
                  color='alert'
                  size='small'
                  isLoading={progressState.busy}
                  onClick={() => void onReset()}
                >
                  {t('eventos:schedule.progress.reset')}
                </Button>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}
      {copied ? (
        <section className={CARD}>
          <div className='flex items-center justify-between gap-3'>
            <h3 className='m-0 text-base font-semibold'>{t('eventos:schedule.copiedTitle')}</h3>
            <Button type='button' variant='text' color='primary' size='small' onClick={() => setCopied(null)}>
              {t('eventos:schedule.close')}
            </Button>
          </div>
          <p className='m-0 text-sm text-muted-foreground'>{t('eventos:schedule.copiedHint')}</p>
          <pre className='m-0 rounded-[10px] bg-secondary px-3.5 py-3 font-main text-sm leading-relaxed whitespace-pre-wrap'>
            {copied}
          </pre>
        </section>
      ) : null}
      {dirty && schedule.warnings.length > 0 ? (
        <p className='m-0 rounded-xl border border-warning/40 bg-warning/5 px-3 py-2 text-sm'>
          {t('eventos:schedule.warnings.stale')}
        </p>
      ) : null}
      {!dirty
        ? schedule.warnings.map(warning => (
            <p
              key={`${warning.code}-${warning.item_ids.join('-')}-${warning.person_name ?? ''}`}
              className='m-0 flex items-start gap-2 rounded-xl border border-warning/40 bg-warning/5 px-3 py-2 text-sm'
            >
              <LuTriangleAlert className='mt-0.5 size-4 shrink-0 text-warning' aria-hidden />
              {warningText(warning, schedule, t)}
            </p>
          ))
        : null}
      {/* Editing waits while a save or publish is on its way: its answer replaces the rows. */}
      <fieldset disabled={busy !== null} className='m-0 grid min-w-0 gap-4 border-0 p-0'>
        <section className='rounded-[14px] border border-border bg-white' aria-label={t('eventos:schedule.orderTitle')}>
          <div className='grid gap-1 p-4'>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <h3 className='m-0 flex items-center gap-1.5 text-base font-semibold'>
                {t('eventos:schedule.orderTitle')}
                <InfoTooltip content={t('eventos:schedule.orderHint')} />
              </h3>
              <p className='m-0 text-sm text-muted-foreground'>{countText}</p>
            </div>
          </div>
          {rows.length === 0 ? (
            <p className='m-0 border-t border-border p-4 text-sm text-muted-foreground'>
              {t('eventos:schedule.empty')}
            </p>
          ) : (
            <ol className='m-0 list-none border-t border-border p-0'>
              {rows.map((row, index) => {
                const position = positions[index];
                const off = Boolean(row.act && position === null);
                const name = rowName(row);
                const stage = row.itemId ? stages.get(row.itemId) : undefined;
                const stageText = off ? '' : stageLabel(stage, t);

                return (
                  <li
                    key={row.key}
                    className={cn(
                      'flex flex-wrap items-center gap-x-3.5 gap-y-2.5 border-t border-[#eee] px-4 py-3 first:border-t-0',
                      off && 'bg-destructive/5',
                    )}
                  >
                    <div
                      className={cn(
                        'grid size-11 shrink-0 place-items-center rounded-xl font-title text-lg font-bold',
                        row.act
                          ? off
                            ? 'bg-[#ececec] text-[#555]'
                            : 'bg-primary text-primary-foreground'
                          : 'bg-secondary text-primary',
                      )}
                    >
                      {row.act ? (
                        <>
                          <span aria-hidden>{off ? '—' : position}</span>
                          <span className='sr-only'>
                            {off ? t('eventos:schedule.noPosition') : t('eventos:schedule.positionLabel', { position })}
                          </span>
                        </>
                      ) : (
                        <>
                          <LuMic className='size-5' aria-hidden />
                          <span className='sr-only'>{t('eventos:schedule.breakRow')}</span>
                        </>
                      )}
                    </div>
                    <div className='grid min-w-0 flex-[1_1_220px] gap-1'>
                      {stage && stageText && stage.status !== 'pending' ? (
                        <div className='flex'>
                          <Badge
                            variant={STAGE_BADGE[stage.status]}
                            size='small'
                            title={
                              stage.changed_by_name
                                ? t('eventos:schedule.progress.statusBy', { name: stage.changed_by_name })
                                : undefined
                            }
                          >
                            {stageText}
                          </Badge>
                        </div>
                      ) : null}
                      {row.act ? (
                        <>
                          <p className='m-0 text-[15px] font-semibold break-words'>
                            {row.act.title ?? t('eventos:schedule.untitledAct')}
                            <span className='font-normal text-muted-foreground'>
                              {' '}
                              · {row.act.participant_type_name}
                            </span>
                          </p>
                          <p className='m-0 text-sm text-muted-foreground'>{actWho(row.act, t)}</p>
                          <div className='flex flex-wrap items-center gap-1.5'>
                            {actDetails(row.act, t).map(detail => (
                              <Badge key={detail} variant='outlineNeutral' size='small'>
                                {detail}
                              </Badge>
                            ))}
                            {!off && !row.act.has_track ? (
                              <Badge variant='outlineTertiary' size='small'>
                                {t('eventos:schedule.noTrack')}
                              </Badge>
                            ) : null}
                            {off ? (
                              <Badge variant='destructive' size='small'>
                                {t('eventos:schedule.notApproved')}
                              </Badge>
                            ) : null}
                          </div>
                        </>
                      ) : (
                        <label className='grid gap-1'>
                          <span className='text-xs font-semibold text-muted-foreground'>
                            {t('eventos:schedule.breakRow')}
                          </span>
                          <Input
                            value={row.title}
                            maxLength={120}
                            placeholder={t('eventos:schedule.breakPlaceholder')}
                            onChange={event => update(index, { title: event.target.value })}
                          />
                        </label>
                      )}
                    </div>
                    <div className='ml-auto flex items-end gap-2 max-sm:w-full'>
                      <label className='grid gap-1 max-sm:flex-1'>
                        <span className='text-xs font-semibold text-muted-foreground'>
                          {t('eventos:schedule.time')}
                        </span>
                        <Input
                          type='time'
                          className='w-32 max-sm:w-full'
                          value={row.time}
                          aria-label={t('eventos:schedule.timeLabel', { title: name })}
                          onChange={event => update(index, { time: event.target.value })}
                        />
                      </label>
                      <button
                        type='button'
                        className={ICON_BUTTON}
                        disabled={index === 0}
                        aria-label={t('eventos:schedule.moveUp', { title: name })}
                        onClick={() => move(index, -1)}
                      >
                        <LuChevronUp className='size-5' aria-hidden />
                      </button>
                      <button
                        type='button'
                        className={ICON_BUTTON}
                        disabled={index === rows.length - 1}
                        aria-label={t('eventos:schedule.moveDown', { title: name })}
                        onClick={() => move(index, 1)}
                      >
                        <LuChevronDown className='size-5' aria-hidden />
                      </button>
                      <button
                        type='button'
                        className={ICON_BUTTON}
                        aria-label={t('eventos:schedule.remove', { title: name })}
                        onClick={() => edit(draft => draft.filter((_, position) => position !== index))}
                      >
                        <LuX className='size-5' aria-hidden />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          <div className='flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-border px-4 py-3'>
            <Button
              type='button'
              variant='text'
              color='primary'
              size='small'
              onClick={() => edit(draft => [...draft, draftBreakRow()])}
            >
              <LuPlus className='size-4' aria-hidden />
              {t('eventos:schedule.addRow')}
            </Button>
            <InfoTooltip content={t('eventos:schedule.addRowHint')} />
          </div>
        </section>
        <section className={CARD} aria-label={t('eventos:schedule.unplacedTitle', { count: unplaced.length })}>
          <div className='grid gap-1'>
            <h3 className='m-0 text-base font-semibold'>
              {t('eventos:schedule.unplacedTitle', { count: unplaced.length })}
            </h3>
            <p className='m-0 text-sm text-muted-foreground'>{t('eventos:schedule.unplacedHint')}</p>
          </div>
          {unplaced.length > 0 ? (
            <ul className='m-0 grid list-none gap-0 p-0'>
              {unplaced.map(act => (
                <li
                  key={act.act_id}
                  className='flex items-center justify-between gap-3 border-t border-[#eee] py-3 first:border-t-0'
                >
                  <div className='grid min-w-0 gap-0.5'>
                    <p className='m-0 text-[15px] font-semibold break-words'>
                      {act.title ?? t('eventos:schedule.untitledAct')}
                      <span className='font-normal text-muted-foreground'>
                        {[act.participant_type_name, ...actDetails(act, t)].map(part => ` · ${part}`).join('')}
                      </span>
                    </p>
                    <p className='m-0 text-sm text-muted-foreground'>{actWho(act, t)}</p>
                  </div>
                  <Button
                    type='button'
                    variant='outlined'
                    color='primary'
                    size='small'
                    className='shrink-0'
                    onClick={() => edit(draft => [...draft, draftActRow(act)])}
                  >
                    {t('eventos:schedule.addToEnd')}
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className='m-0 rounded-xl bg-secondary px-3 py-2 text-sm'>
              {rows.some(row => row.act) ? t('eventos:schedule.allPlaced') : t('eventos:schedule.noneApproved')}
            </p>
          )}
        </section>
      </fieldset>
    </div>
  );
}
