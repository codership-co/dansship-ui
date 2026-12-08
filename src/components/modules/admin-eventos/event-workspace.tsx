import { Button } from 'polpo/components';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuCopy, LuEye } from 'react-icons/lu';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';

import { InfoTooltip } from './editor-field';
import { ADMIN_FIELDS, ADMIN_TAB, ADMIN_TABS_LIST } from './event-admin-styles';
import { EventCancelButton } from './event-cancel-button';
import { EventInfoForm } from './event-info-form';
import { EventLifecycleNote } from './event-lifecycle-note';
import { EventRefundsPanel } from './event-refunds-panel';
import { EventSchedulePanel } from './event-schedule-panel';
import { ParticipantTypesPanel } from './participant-types-panel';
import { ParticipationPeopleTable } from './participation-people-table';
import { ParticipationSummaryPanel } from './participation-summary';
import { useDuplicateEvent } from './use-duplicate-event';

import { SectionEmpty } from '@components/containers/section-empty';
import { EventPhaseBadge } from '@components/modules/eventos';
import { Switch, Tabs, TabsContent, TabsList, TabsTrigger } from '@components/ui';
import { useOrPermissions } from '@contexts';
import { DansshipAPI, participationErrorMessage, type EventAdmin } from '@core/api';
import { PageURLS } from '@core/constants';
import { PERMISSION } from '@core/permissions';
import { cn } from '@helpers';
import { usePromise } from '@hooks';

export const EVENT_ADMIN_TABS = ['info', 'types', 'summary', 'people', 'schedule'] as const;
export type EventAdminTab = (typeof EVENT_ADMIN_TABS)[number];

/** While creating, only Información and Tipos de participante exist. */
const CREATE_TABS: ReadonlyArray<EventAdminTab> = ['info', 'types'];

function asTab(value: string | null, tabs: ReadonlyArray<EventAdminTab>): EventAdminTab {
  return tabs.includes(value as EventAdminTab) ? (value as EventAdminTab) : 'info';
}

/**
 * One page for every event configured by participant types: Información, Tipos de participante,
 * Resumen and Inscritos. Panels stay mounted (forceMount) so unsaved edits survive a tab switch.
 */
export function EventWorkspace({ event: initialEvent }: { event?: EventAdmin }) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [event, setEvent] = useState(initialEvent);
  const [publishing, setPublishing] = useState(false);
  const tab0 = params.get('tab');
  /*
   * «Cronograma» exists while a type allows acts (ADR-064 addenda 2026-12-06); checked again on each tab change,
   * so turning «Permite varios números» on in Tipos de participante shows it.
   */
  const { response: typesResponse } = usePromise(
    () => DansshipAPI.participationAdmin.listTypes(event?.id ?? ''),
    Boolean(event),
    [event?.id, tab0],
  );
  const [hasActs, setHasActs] = useState(false);

  // A failed reload keeps the tab (and its unsaved changes) as it was.
  useEffect(() => {
    if (typesResponse?.ok) setHasActs(typesResponse.data.some(type => type.allows_multiple_acts));
  }, [typesResponse]);
  const tabs = event ? EVENT_ADMIN_TABS.filter(item => item !== 'schedule' || hasActs) : CREATE_TABS;
  const tab = asTab(tab0, tabs);
  const { duplicate, duplicatingId } = useDuplicateEvent();
  /** Remounts what shows signups after a cancellation or a refund. */
  const [refreshKey, setRefreshKey] = useState(0);
  const canValidate = useOrPermissions([PERMISSION.EVENT_ENTRY_VALIDATE]);

  const changeTab = (value: string) =>
    setParams(
      current => {
        const next = new URLSearchParams(current);
        next.set('tab', value);

        return next;
      },
      { replace: true },
    );

  const setPublished = async (published: boolean) => {
    if (!event) return;

    setPublishing(true);
    try {
      const { ok, data, error } = await DansshipAPI.eventosAdmin.updateEvent(event.id, {
        status: published ? 'published' : 'draft',
      });

      if (!ok || !data) {
        toast.error(participationErrorMessage(error, t, 'eventos:admin.saveFailed'));

        return;
      }

      setEvent(data);
      toast.success(published ? t('eventos:info.publishedToast') : t('eventos:info.draftToast'));
    } finally {
      setPublishing(false);
    }
  };

  const onCancelled = (cancelledEvent: EventAdmin) => {
    setEvent(cancelledEvent);
    setRefreshKey(value => value + 1);
  };

  const phase = event?.phase ?? 'draft';
  const published = phase === 'published';
  const cancelled = phase === 'cancelled';
  const canSwitch = phase === 'draft' || published;
  const unpublishLocked = published && event?.can_unpublish === false;

  return (
    <Tabs value={tab} onValueChange={changeTab} className={cn('gap-5', ADMIN_FIELDS)}>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div className='grid min-w-0 gap-1'>
          <Link className='w-fit text-sm font-semibold text-primary' to={PageURLS.admin.eventos} viewTransition>
            {t('eventos:admin.backToList')}
          </Link>
          <div className='flex flex-wrap items-center gap-2.5'>
            <h2 className='m-0 text-primary'>{event?.name ?? t('eventos:info.newEvent')}</h2>
            <EventPhaseBadge phase={phase} />
          </div>
          <p className='m-0 text-sm text-muted-foreground'>{event?.type_label ?? t('eventos:info.unpublished')}</p>
        </div>
        <div className='flex flex-wrap items-center gap-2.5'>
          {canSwitch ? (
            <label className='flex items-center gap-2 rounded-full border border-border bg-white px-3 py-1.5 text-sm font-semibold'>
              {t(`eventos:lifecycle.phase.${phase}`)}
              <Switch
                aria-label={t('eventos:admin.published')}
                checked={published}
                disabled={!event || publishing || unpublishLocked}
                onCheckedChange={value => void setPublished(value)}
              />
            </label>
          ) : null}
          {event ? (
            event.starts_at ? (
              <Link to={PageURLS.eventoPreview(event.slug)} target='_blank' rel='noreferrer'>
                <Button type='button' variant='outlined' color='primary' title={t('eventos:previewMode.buttonHint')}>
                  <LuEye className='size-4' aria-hidden />
                  {t('eventos:previewMode.button')}
                </Button>
              </Link>
            ) : (
              <span className='flex items-center gap-1'>
                <Button type='button' variant='outlined' color='primary' disabled>
                  <LuEye className='size-4' aria-hidden />
                  {t('eventos:previewMode.button')}
                </Button>
                <InfoTooltip content={t('eventos:previewMode.needsDates')} />
              </span>
            )
          ) : null}
          {event && cancelled ? (
            <Button
              type='button'
              variant='outlined'
              color='primary'
              disabled={duplicatingId !== null}
              onClick={() => void duplicate(event.id)}
            >
              <LuCopy className='size-4' aria-hidden />
              {t('eventos:lifecycle.duplicate')}
            </Button>
          ) : null}
          {event && canValidate && !cancelled ? (
            <Link to={PageURLS.admin.entryDoorEvent(event.id)} viewTransition>
              <Button type='button' variant='outlined' color='primary'>
                {t('eventos:door.fromEvent')}
              </Button>
            </Link>
          ) : null}
          {event ? <EventCancelButton event={event} onCancelled={onCancelled} /> : null}
        </div>
      </div>
      <TabsList className={ADMIN_TABS_LIST}>
        {tabs.map(item => (
          <TabsTrigger key={item} value={item} className={ADMIN_TAB}>
            {t(`eventos:participation.tabs.${item}`)}
          </TabsTrigger>
        ))}
      </TabsList>
      {/* The event's lifecycle note is about the event, not its running order: it would confuse in Cronograma. */}
      {event && tab !== 'schedule' ? <EventLifecycleNote event={event} /> : null}
      <TabsContent value='info' forceMount className='data-[state=inactive]:hidden'>
        {/* A cancelled event is read-only: to hold it again, it is duplicated. */}
        <fieldset disabled={cancelled} className='m-0 min-w-0 border-0 p-0'>
          <EventInfoForm event={event} onSaved={setEvent} />
        </fieldset>
      </TabsContent>
      <TabsContent value='types' forceMount className='data-[state=inactive]:hidden'>
        {event ? (
          <ParticipantTypesPanel
            eventId={event.id}
            eventCapacity={event.capacity}
            isPrivate={event.visibility === 'invite_only'}
            isDraftEvent={event.status === 'draft'}
            isReadOnly={cancelled}
          />
        ) : (
          <p className='rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground'>
            {t('eventos:info.typesAfterSave')}
          </p>
        )}
      </TabsContent>
      {event ? (
        <>
          <TabsContent value='summary' forceMount className='data-[state=inactive]:hidden'>
            {event.starts_at ? (
              <ParticipationSummaryPanel key={refreshKey} eventId={event.id} />
            ) : (
              <SectionEmpty message={t('eventos:participation.undatedDraft')} />
            )}
          </TabsContent>
          <TabsContent value='people' forceMount className='data-[state=inactive]:hidden'>
            {event.starts_at ? (
              <>
                {cancelled ? (
                  <div className='mb-6'>
                    <EventRefundsPanel eventId={event.id} onChanged={() => setRefreshKey(value => value + 1)} />
                  </div>
                ) : null}
                <ParticipationPeopleTable
                  key={refreshKey}
                  eventId={event.id}
                  eventSlug={event.slug}
                  eventName={event.name}
                  eventStartsAt={event.starts_at}
                  isCancelled={cancelled}
                />
              </>
            ) : (
              <SectionEmpty message={t('eventos:participation.undatedDraft')} />
            )}
          </TabsContent>
          {hasActs ? (
            <TabsContent value='schedule' forceMount className='data-[state=inactive]:hidden'>
              <EventSchedulePanel
                eventId={event.id}
                eventName={event.name}
                eventSlug={event.slug}
                eventStartsAt={event.starts_at}
                active={tab === 'schedule'}
              />
            </TabsContent>
          ) : null}
        </>
      ) : null}
    </Tabs>
  );
}
