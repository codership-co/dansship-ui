import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  instantDay,
  longDay,
  MedalImage,
  medalName,
  medalText,
  movementText,
  redeemedItemName,
  redemptionStatusText,
  signedPoints,
} from '../rewards';

import { AdjustPointsDialog } from './adjust-points-dialog';

import { SpinnerLoader } from '@components/loaders';
import { ListPagination } from '@components/navigation';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui';
import { DansshipAPI, type RewardMovement, type RewardRedemption } from '@core/api';
import { usePagedList, usePromise } from '@hooks';

const PAGE_SIZE = 5;

/** Vista 360 «Puntos y medallas» (ADR-086). Only the points are adjusted here: redemptions are managed in /admin/rewards. */
export function UserRewardsTab({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [adjustments, setAdjustments] = useState(0);
  const { response, isLoading, reFetch } = usePromise(() => DansshipAPI.rewardsAdmin.getUserSummary(userId), true, [
    userId,
  ]);
  const rewards = response?.ok ? response.data : null;

  if (!rewards) {
    return isLoading || !response ? (
      <div className='flex justify-center p-8'>
        <SpinnerLoader />
      </div>
    ) : (
      <p className='py-8 text-center text-sm text-muted-foreground'>{t('rewards:admin.loadFailed')}</p>
    );
  }

  const stats = [
    {
      label: t('rewards:admin.user.balance'),
      value: rewards.balance ?? t('rewards:admin.user.balanceMinor'),
    },
    ...(rewards.classes_taught_this_year !== null
      ? [
          {
            label: t('rewards:admin.user.taught', { year: rewards.year }),
            value: rewards.classes_taught_this_year,
          },
        ]
      : []),
    { label: t('rewards:admin.user.streak'), value: t('rewards:streak.weeks', { count: rewards.streak_weeks }) },
    { label: t('rewards:admin.user.classes', { year: rewards.year }), value: rewards.classes_this_year },
    { label: t('rewards:admin.user.medals'), value: rewards.medals.length },
  ];

  return (
    <div className='grid grid-cols-[minmax(0,1fr)] gap-6'>
      {rewards.balance !== null ? (
        <div className='flex justify-end'>
          <Button type='button' color='primary' variant='outlined' size='small' onClick={() => setIsAdjusting(true)}>
            {t('rewards:admin.user.adjust.action')}
          </Button>
          <AdjustPointsDialog
            userId={userId}
            balance={rewards.balance}
            open={isAdjusting}
            onClose={() => setIsAdjusting(false)}
            onSaved={() => {
              setIsAdjusting(false);
              setAdjustments(count => count + 1);
              void reFetch();
            }}
          />
        </div>
      ) : null}

      <dl className='m-0 grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3'>
        {stats.map(stat => (
          <div key={stat.label} className='rounded-xl border border-border bg-white p-4'>
            <dt className='text-sm text-muted-foreground'>{stat.label}</dt>
            <dd className='m-0 mt-1 text-xl font-bold text-primary'>{stat.value}</dd>
          </div>
        ))}
      </dl>

      <section className='grid gap-3'>
        <h3 className='m-0 text-lg font-semibold'>{t('rewards:admin.user.medals')}</h3>
        {rewards.medals.length ? (
          <ul className='m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-3 p-0'>
            {rewards.medals.map(medal => (
              <li
                key={medal.code}
                className='flex items-center gap-3 rounded-xl border border-border bg-white px-4 py-3'
              >
                <MedalImage medal={medal} className='size-11' />
                <div className='min-w-0'>
                  <p className='m-0 text-sm font-semibold'>{medalName(t, medal)}</p>
                  <p className='m-0 text-sm text-muted-foreground'>
                    {medal.has_podium || medal.levels_won.some(({ times }) => times > 1)
                      ? medalText(t, medal, false)
                      : medal.awarded_on
                        ? t('rewards:admin.user.awardedOn', { date: longDay(medal.awarded_on) })
                        : null}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className='m-0 text-sm text-muted-foreground'>{t('rewards:admin.user.noMedals')}</p>
        )}
      </section>

      <UserRedemptions key={`redemptions-${userId}`} userId={userId} />
      <UserMovements key={`movements-${userId}-${adjustments}`} userId={userId} />
    </div>
  );
}

function UserRedemptions({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const list = usePagedList<RewardRedemption>(
    params => DansshipAPI.rewardsAdmin.getUserRedemptions(userId, params),
    PAGE_SIZE,
  );

  return (
    <ListSection
      title={t('rewards:admin.user.redemptions')}
      empty={t('rewards:admin.user.noRedemptions')}
      columns={[
        t('rewards:admin.columns.item'),
        t('rewards:admin.columns.points'),
        t('rewards:admin.columns.date'),
        t('rewards:admin.columns.status'),
      ]}
      rows={list.items.map(item => ({
        id: item.id,
        cells: [
          redeemedItemName(t, item.kind, item.item_name),
          item.points_cost,
          instantDay(item.created_at),
          redemptionStatusText(t, item, 'admin'),
        ],
      }))}
      list={list}
    />
  );
}

function UserMovements({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const list = usePagedList<RewardMovement>(
    params => DansshipAPI.rewardsAdmin.getUserMovements(userId, params),
    PAGE_SIZE,
  );

  return (
    <ListSection
      title={t('rewards:history.movements')}
      empty={t('rewards:admin.user.noMovements')}
      columns={[
        t('rewards:admin.columns.movement'),
        t('rewards:admin.columns.date'),
        t('rewards:admin.columns.points'),
      ]}
      rows={list.items.map(item => ({
        id: item.id,
        cells: [movementText(t, item, 'admin'), instantDay(item.occurred_at), signedPoints(item.points)],
      }))}
      list={list}
    />
  );
}

interface ListSectionProps {
  title: string;
  empty: string;
  columns: Array<string>;
  rows: Array<{ id: string; cells: Array<string | number> }>;
  list: ReturnType<typeof usePagedList<unknown>>;
}

function ListSection({ title, empty, columns, rows, list }: ListSectionProps) {
  const { t } = useTranslation();

  return (
    <section className='grid grid-cols-[minmax(0,1fr)] gap-3'>
      <h3 className='m-0 text-lg font-semibold'>{title}</h3>
      {list.isLoading && !rows.length ? (
        <div className='flex justify-center p-6'>
          <SpinnerLoader />
        </div>
      ) : list.hasError ? (
        <p className='m-0 text-sm text-muted-foreground'>{t('rewards:history.loadFailed')}</p>
      ) : rows.length ? (
        <div className='rounded-md border border-border bg-white'>
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map(column => (
                  <TableHead key={column}>{column}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(row => (
                <TableRow key={row.id}>
                  {row.cells.map((cell, index) => (
                    <TableCell key={columns[index]}>{cell}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <p className='m-0 text-sm text-muted-foreground'>{empty}</p>
      )}
      <ListPagination page={list.page} pageSize={list.pageSize} total={list.total} onPageChange={list.setPage} />
    </section>
  );
}
