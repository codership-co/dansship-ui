import { Button } from 'polpo/components';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { SectionHeading } from '@components/containers';
import { SpinnerLoader } from '@components/loaders';
import { GridEvent, ScheduleGrid } from '@components/modules';
import { Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@components/ui';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';
import { AgendaEventType, buildAgendaConflicts, DansshipAPI } from '@core/api';
import { PageURLS } from '@core/constants';
import { AdminPermissions } from '@core/permissions';
import { formatDateTime } from '@helpers';
import { usePromise } from '@hooks';

const AGENDA_EVENT_TYPES: Array<AgendaEventType> = [
  'studio_class',
  'space_rental_external',
  'internal_reserved_use',
  'blocked_space',
  'workshop',
];

function formatDateInput(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function toIsoBoundary(dateValue: string, endOfDay: boolean): string {
  const date = new Date(`${dateValue}T00:00:00`);

  if (endOfDay) {
    date.setHours(23, 59, 59, 999);
  }

  return date.toISOString();
}

function eventKey(sourceId: string, startTime: string): string {
  return `${sourceId}-${startTime}`;
}

function AdminAgendaPage() {
  const { t } = useTranslation();
  const today = new Date();
  const nextWeek = new Date(today);
  nextWeek.setDate(nextWeek.getDate() + 7);

  const [startDate, setStartDate] = useState(formatDateInput(today));
  const [endDate, setEndDate] = useState(formatDateInput(nextWeek));
  const [roomId, setRoomId] = useState('all');
  const [eventTypeFilter, setEventTypeFilter] = useState<'all' | AgendaEventType>('all');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const startAt = useMemo(() => toIsoBoundary(startDate, false), [startDate]);
  const endAt = useMemo(() => toIsoBoundary(endDate, true), [endDate]);

  const {
    response: eventsData,
    isLoading: isLoadingEvents,
    reFetch: getAgendaEvents,
  } = usePromise(() =>
    DansshipAPI.schedulesAdmin.getAgendaEvents({
      start_at: startAt,
      end_at: endAt,
      room_id: roomId === 'all' ? undefined : roomId,
    }),
  );

  const { response: rooms } = usePromise(() => DansshipAPI.studioRental.getRooms());

  const events = useMemo(() => eventsData?.data ?? [], [eventsData?.data]);
  const conflicts = useMemo(() => buildAgendaConflicts(events), [events]);

  const roomNameById = useMemo(() => {
    const dictionary: Record<string, string> = {};
    (rooms?.data ?? []).forEach(room => {
      dictionary[room.id] = room.name;
    });

    return dictionary;
  }, [rooms?.data]);

  const filteredEvents = useMemo(
    () =>
      events
        .filter(event => eventTypeFilter === 'all' || event.event_type === eventTypeFilter)
        .sort((left, right) => new Date(left.start_time).getTime() - new Date(right.start_time).getTime()),
    [events, eventTypeFilter],
  );

  // The grid falls back to the raw event type when an event has no title.
  const gridEvents = useMemo<Array<GridEvent>>(
    () =>
      filteredEvents.map(event => ({
        ...event,
        metadata: { ...event.metadata, title: event.metadata?.title || t(`admin:agenda.types.${event.event_type}`) },
      })),
    [filteredEvents, t],
  );

  useEffect(() => {
    if (filteredEvents.length === 0) {
      setSelectedEventId(null);

      return;
    }

    if (!selectedEventId) {
      setSelectedEventId(eventKey(filteredEvents[0].source_id, filteredEvents[0].start_time));

      return;
    }

    const found = filteredEvents.some(event => eventKey(event.source_id, event.start_time) === selectedEventId);

    if (!found) {
      setSelectedEventId(eventKey(filteredEvents[0].source_id, filteredEvents[0].start_time));
    }
  }, [filteredEvents, selectedEventId]);

  const selectedEvent =
    filteredEvents.find(event => eventKey(event.source_id, event.start_time) === selectedEventId) ?? null;

  const typeOptions: Array<{ value: 'all' | AgendaEventType; label: string }> = [
    { value: 'all', label: t('admin:agenda.filters.all') },
    ...AGENDA_EVENT_TYPES.map(type => ({ value: type, label: t(`admin:agenda.types.${type}`) })),
  ];

  return (
    <div className='mx-auto max-w-7xl px-4 py-8 space-y-4 pt-20'>
      <header className='rounded-[calc(var(--radius)+4px)] bg-[hsl(var(--surface-container-low))] p-5'>
        <div className='flex flex-col gap-3 md:flex-row md:items-center md:justify-between'>
          <div>
            <SectionHeading className='mb-0' title={t('admin:agenda.title')} subtitle={t('admin:agenda.subtitle')} />
          </div>

          <div className='flex flex-wrap gap-2'>
            <Link to='/admin/studio-rental?tab=reserved-use'>
              <Button color='primary' variant='outlined' size='small'>
                {t('admin:agenda.actions.addReservedUse')}
              </Button>
            </Link>
            <Link to='/admin/agenda/conflicts'>
              <Button color='primary' variant='outlined' size='small'>
                {t('admin:agenda.actions.openConflictQueue')}
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {conflicts.length > 0 ? (
        <div className='flex flex-col gap-2 rounded-(--radius) bg-[hsl(var(--error-container))] px-4 py-3 text-sm md:flex-row md:items-center md:justify-between'>
          <span className='text-destructive'>
            {t('admin:agenda.conflictBanner', {
              count: conflicts.length,
            })}
          </span>
          <Link to='/admin/agenda/conflicts'>
            <Button color='primary' variant='outlined' size='small'>
              {t('admin:agenda.conflictBannerAction')}
            </Button>
          </Link>
        </div>
      ) : null}

      <section className='rounded-[calc(var(--radius)+4px)] bg-[hsl(var(--surface-container-low))] p-4'>
        <div className='grid gap-3 lg:grid-cols-4'>
          <div>
            <label className='text-xs font-medium uppercase tracking-[0.05em] text-muted-foreground'>
              {t('admin:agenda.filters.startDate')}
            </label>
            <Input type='date' value={startDate} onChange={event => setStartDate(event.target.value)} />
          </div>

          <div>
            <label className='text-xs font-medium uppercase tracking-[0.05em] text-muted-foreground'>
              {t('admin:agenda.filters.endDate')}
            </label>
            <Input type='date' value={endDate} onChange={event => setEndDate(event.target.value)} />
          </div>

          <div>
            <label className='text-xs font-medium uppercase tracking-[0.05em] text-muted-foreground'>
              {t('admin:agenda.filters.room')}
            </label>
            <Select value={roomId} onValueChange={setRoomId}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='all'>{t('admin:agenda.filters.allRooms')}</SelectItem>
                {(rooms?.data ?? []).map(room => (
                  <SelectItem key={room.id} value={room.id}>
                    {room.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className='text-xs font-medium uppercase tracking-[0.05em] text-muted-foreground'>
              {t('admin:agenda.filters.eventType')}
            </label>
            <div className='mt-1 flex flex-wrap gap-1.5'>
              {typeOptions.map(option => (
                <Button
                  color='primary'
                  variant={eventTypeFilter === option.value ? 'solid' : 'outlined'}
                  size='small'
                  key={option.value}
                  onClick={() => setEventTypeFilter(option.value)}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className='grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]'>
        <section className='min-w-0 rounded-[calc(var(--radius)+4px)] bg-[hsl(var(--surface-container-low))] p-4'>
          <h2 className='text-primary'>{t('admin:agenda.timeline.title')}</h2>
          <p className='mt-1 text-sm text-muted-foreground'>{t('admin:agenda.timeline.subtitle')}</p>

          <div className='mt-4 space-y-2'>
            {isLoadingEvents ? (
              <SpinnerLoader message={t('admin:agenda.timeline.loading')} />
            ) : !eventsData?.ok ? (
              <div className='rounded-(--radius) bg-[hsl(var(--error-container))] px-3 py-2 text-sm text-destructive'>
                <p>{t('admin:agenda.timeline.error')}</p>
                <Button
                  color='primary'
                  variant='outlined'
                  size='small'
                  className='mt-2'
                  onClick={() => void getAgendaEvents()}
                >
                  {t('admin:agenda.timeline.retry')}
                </Button>
              </div>
            ) : filteredEvents.length === 0 ? (
              <p className='text-sm text-muted-foreground'>{t('admin:agenda.timeline.empty')}</p>
            ) : (
              <div className='overflow-x-auto'>
                <ScheduleGrid
                  weekDate={startDate}
                  events={gridEvents}
                  onClassClick={event => {
                    if ('source_id' in event) {
                      setSelectedEventId(eventKey(event.source_id, event.start_time));
                    }
                  }}
                  scheduleStatus='published'
                />
              </div>
            )}
          </div>
        </section>

        <aside className='min-w-0 break-words rounded-[calc(var(--radius)+4px)] bg-[hsl(var(--surface-container-low))] p-4'>
          <h2 className='text-primary'>{t('admin:agenda.inspector.title')}</h2>

          {!selectedEvent ? (
            <p className='mt-3 text-sm text-muted-foreground'>{t('admin:agenda.inspector.empty')}</p>
          ) : (
            <div className='mt-3 space-y-2 rounded-(--radius) bg-[hsl(var(--surface-container-highest))] p-3 text-sm'>
              <p>
                <span className='font-semibold text-primary'>{t('admin:agenda.inspector.type')}:</span>{' '}
                {t(`admin:agenda.types.${selectedEvent.event_type}`)}
              </p>
              <p>
                <span className='font-semibold text-primary'>{t('admin:agenda.inspector.room')}:</span>{' '}
                {roomNameById[selectedEvent.room_id] ?? selectedEvent.room_id}
              </p>
              <p>
                <span className='font-semibold text-primary'>{t('admin:agenda.inspector.status')}:</span>{' '}
                {selectedEvent.status
                  ? t(`admin:agenda.statuses.${selectedEvent.status}`, { defaultValue: selectedEvent.status })
                  : t('admin:agenda.inspector.none')}
              </p>
              <p>
                <span className='font-semibold text-primary'>{t('admin:agenda.inspector.sourceId')}:</span>{' '}
                {selectedEvent.source_id}
              </p>
              <p>
                <span className='font-semibold text-primary'>{t('admin:agenda.inspector.time')}:</span>{' '}
                {formatDateTime(selectedEvent.start_time, 'es')} - {formatDateTime(selectedEvent.end_time, 'es')}
              </p>

              {Object.entries(selectedEvent.metadata ?? {}).length > 0 ? (
                <div>
                  <p className='font-semibold text-primary'>{t('admin:agenda.inspector.metadata')}</p>
                  <div className='mt-1 space-y-1 text-xs text-muted-foreground'>
                    {Object.entries(selectedEvent.metadata).map(([key, value]) => (
                      <p key={key}>
                        {key}: {value}
                      </p>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export const SecureAdminAgendaPage = SecurityGuard(AdminAgendaPage, {
  featureFlags: [FEATURE_FLAG.areAdminPagesEnabled],
  orPermissions: AdminPermissions.scheduleManage,
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
