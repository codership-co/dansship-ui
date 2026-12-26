import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { LuMedal } from 'react-icons/lu';

import { dayAndMonth, longDay, medalName, medalText, monthAndYear, noticeText } from './reward-text';

import { Card, CardContent } from '@components/ui';
import { cn } from '@helpers';

import type { RewardMedal, RewardRate, RewardRateGroup, RewardSummary } from '@core/api';

interface RewardsSummaryTabProps {
  summary: RewardSummary;
  onSelectPerson: (userId: string) => void;
  onRedeem: () => void;
}

/** «Resumen»: points, streak, classes, medals and how to earn points. */
export function RewardsSummaryTab({ summary, onSelectPerson, onRedeem }: RewardsSummaryTabProps) {
  const { t } = useTranslation();
  const person = summary.people.find(item => item.user_id === summary.person_user_id);
  const isSelf = person?.is_self ?? true;
  const name = person?.name ?? '';

  return (
    <div className='grid grid-cols-[minmax(0,1fr)] gap-6'>
      {summary.people.length > 1 ? (
        <div role='group' aria-label={t('rewards:family')} className='flex flex-wrap items-center gap-2'>
          <span className='text-sm text-muted-foreground'>{t('rewards:family')}</span>
          {summary.people.map(item => (
            <Button
              key={item.user_id}
              type='button'
              color='primary'
              size='small'
              variant={item.user_id === summary.person_user_id ? 'solid' : 'outlined'}
              aria-pressed={item.user_id === summary.person_user_id}
              onClick={() => onSelectPerson(item.user_id)}
            >
              {item.name}
            </Button>
          ))}
        </div>
      ) : null}

      {summary.expiring ? (
        <p role='status' className='m-0 rounded-xl border border-tertiary-700 bg-tertiary-100 px-4 py-3 text-sm'>
          {t('rewards:expiring', {
            count: summary.expiring.points,
            year: summary.expiring.season_year,
            date: longDay(summary.expiring.expires_on),
          })}
        </p>
      ) : null}

      <div className='grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[1.2fr_1fr_1fr]'>
        {summary.balance !== null ? (
          <StatCard highlighted title={t('rewards:points.title')}>
            <p className='m-0 font-title text-5xl font-bold text-primary'>{summary.balance}</p>
            <p className='m-0 text-sm'>{balanceHint(summary)}</p>
            <div>
              <Button type='button' color='primary' variant='solid' size='small' onClick={onRedeem}>
                {t('rewards:points.redeem')}
              </Button>
            </div>
          </StatCard>
        ) : (
          <StatCard highlighted title={t('rewards:points.minorTitle')}>
            <p className='m-0 text-sm'>{t('rewards:points.minorHint', { name })}</p>
          </StatCard>
        )}

        {summary.student ? <StudentStats summary={summary} isSelf={isSelf} name={name} /> : null}
        {summary.team ? <TeamStats summary={summary} /> : null}
      </div>

      {summary.medals.length ? (
        <section className='grid gap-3'>
          <h3 className='m-0 text-lg font-semibold'>{t('rewards:medals.title')}</h3>
          <ul className='m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-3 p-0 sm:grid-cols-2'>
            {summary.medals.map(medal => (
              <MedalItem key={`${medal.code}-${medal.edition ?? ''}`} medal={medal} isSelf={isSelf} />
            ))}
          </ul>
        </section>
      ) : null}

      {summary.rate_groups.map((group, index) => (
        <RateGroup key={group.audience} group={group} summary={summary} isFirst={index === 0} />
      ))}
    </div>
  );

  function balanceHint({ class_points_cost, class_missing_points, can_redeem_merch }: RewardSummary) {
    if (class_points_cost !== null && class_missing_points !== null) {
      return class_missing_points === 0
        ? t('rewards:points.enoughForClass')
        : t('rewards:points.missingForClass', { count: class_missing_points });
    }

    return can_redeem_merch ? t('rewards:points.enoughForMerch') : t('rewards:points.keepGoing');
  }
}

function StatCard({
  title,
  highlighted = false,
  children,
}: {
  title: string;
  highlighted?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Card className={cn('py-5', highlighted && 'border-primary-100 bg-primary-100')}>
      <CardContent className='grid gap-2 px-5'>
        <h3 className='m-0 text-lg font-semibold'>{title}</h3>
        {children}
      </CardContent>
    </Card>
  );
}

const StatValue = ({ children }: { children: React.ReactNode }) => (
  <p className='m-0 font-title text-2xl font-bold text-primary'>{children}</p>
);

const StatHint = ({ children }: { children: React.ReactNode }) => (
  <p className='m-0 text-sm text-muted-foreground'>{children}</p>
);

function StudentStats({ summary, isSelf, name }: { summary: RewardSummary; isSelf: boolean; name: string }) {
  const { t } = useTranslation();
  const { student, year, counting_starts_on: countingStartsOn } = summary;

  if (!student) return null;

  const { streak } = student;
  const suffix = isSelf ? '' : 'For';
  const countingYear = Number(countingStartsOn.slice(0, 4));
  const hints = [
    !streak.current_weeks ? t(`rewards:streak.noneHint${suffix}`) : null,
    streak.current_weeks && !streak.attended_this_week && isSelf ? t('rewards:streak.comeThisWeek') : null,
    streak.best_weeks > streak.current_weeks ? t(`rewards:streak.best${suffix}`, { count: streak.best_weeks }) : null,
    streak.previous_year_best_weeks
      ? t(`rewards:streak.previousYear${suffix}`, { year: year - 1, count: streak.previous_year_best_weeks })
      : null,
    streak.current_weeks && streak.protection_weeks_left && isSelf
      ? t('rewards:streak.protection', { count: streak.protection_weeks_left })
      : null,
  ].filter(Boolean);

  return (
    <>
      <StatCard title={isSelf ? t('rewards:streak.title') : t('rewards:streak.titleFor', { name })}>
        <StatValue>
          {streak.current_weeks ? t('rewards:streak.weeks', { count: streak.current_weeks }) : t('rewards:streak.none')}
        </StatValue>
        <StatHint>{hints.join(' ')}</StatHint>
      </StatCard>
      <StatCard title={t('rewards:classes.title', { year })}>
        <StatValue>{student.classes_this_year}</StatValue>
        <StatHint>
          {year < countingYear
            ? t('rewards:classes.notStarted', { date: longDay(countingStartsOn) })
            : year > countingYear
              ? t('rewards:classes.total', { count: student.classes_total, year: countingYear })
              : t('rewards:classes.since')}
        </StatHint>
      </StatCard>
    </>
  );
}

function TeamStats({ summary }: { summary: RewardSummary }) {
  const { t } = useTranslation();
  const { team, year } = summary;

  if (!team) return null;

  return (
    <>
      <StatCard title={t('rewards:team.taughtTitle')}>
        <StatValue>{t('rewards:team.taughtValue', { count: team.classes_taught_this_year, year })}</StatValue>
        <StatHint>{t('rewards:team.sameDay', { count: team.same_day_attendance_this_year })}</StatHint>
      </StatCard>
      <StatCard title={t('rewards:team.timeTitle')}>
        <StatValue>{t('rewards:team.months', { count: team.months_in_team })}</StatValue>
        {team.team_since ? (
          <StatHint>{t('rewards:team.since', { date: monthAndYear(team.team_since) })}</StatHint>
        ) : null}
      </StatCard>
    </>
  );
}

function MedalItem({ medal, isSelf }: { medal: RewardMedal; isSelf: boolean }) {
  const { t } = useTranslation();
  const text = medalText(t, medal, isSelf);

  return (
    <li className='flex items-center gap-4 rounded-xl border bg-card p-4'>
      <span
        aria-hidden='true'
        className={cn(
          'grid size-11 flex-none place-items-center rounded-full',
          medal.is_awarded ? 'bg-tertiary-100 text-tertiary-800' : 'bg-gray-100 text-gray-500',
        )}
      >
        <LuMedal className='size-5' />
      </span>
      <div className='grid min-w-0 flex-1 gap-1.5'>
        <p className='m-0 font-semibold'>{medalName(medal)}</p>
        <p className='m-0 text-sm text-muted-foreground'>{text}</p>
        {!medal.is_awarded ? (
          <progress
            aria-label={text}
            className='h-2 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-gray-200 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary'
            value={medal.current}
            max={medal.target}
          />
        ) : null}
      </div>
    </li>
  );
}

function RateGroup({ group, summary, isFirst }: { group: RewardRateGroup; summary: RewardSummary; isFirst: boolean }) {
  const { t } = useTranslation();
  const isExtra = summary.profile === 'substitute' && group.audience === 'student';

  const label = (rate: RewardRate) => {
    if (rate.reason === 'late_cancel' && rate.count) {
      return t('rewards:rates.late_cancelNotice', { notice: noticeText(t, rate.count) });
    }

    return t(`rewards:rates.${rate.reason}`, { count: rate.count ?? 0 });
  };

  if (!group.rates.length) return null;

  return (
    <Card className='py-5'>
      <CardContent className='grid gap-2 px-5'>
        <h3 className='m-0 text-lg font-semibold'>
          {isExtra ? t('rewards:rates.titleSubstituteStudent') : t(`rewards:rates.title.${group.audience}`)}
        </h3>
        <dl className='m-0 divide-y'>
          {group.rates.map(rate => (
            <div key={rate.reason} className='flex items-center justify-between gap-3 py-3'>
              <dt className='text-sm'>{label(rate)}</dt>
              <dd className='m-0 flex-none font-bold text-primary'>+{rate.points}</dd>
            </div>
          ))}
        </dl>
        <p className='m-0 text-sm text-muted-foreground'>
          {t(`rewards:rates.note.${group.audience}`)}{' '}
          {isFirst ? t('rewards:rates.expiry', { date: dayAndMonth(summary.year_points_expire_on) }) : null}
        </p>
      </CardContent>
    </Card>
  );
}
