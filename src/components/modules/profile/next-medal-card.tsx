import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { MedalImage } from '../rewards/medal-image';
import { levelText, medalName, medalText } from '../rewards/reward-text';
import { RewardsProgress } from '../rewards/rewards-progress';

import { type RewardMedal, type RewardSummary } from '@core/api';
import { PageURLS } from '@core/constants';

const CLASS_METRICS: Array<RewardMedal['metric']> = ['classes_attended', 'classes_taught'];

const progress = (medal: RewardMedal) => medal.current / medal.target;

/** The next class medal; once they have them all, the one closest to being reached. */
export function nextMedal({ medals, team }: Pick<RewardSummary, 'medals' | 'team'>): RewardMedal | null {
  const pending = medals.filter(medal => !medal.is_awarded && medal.target > medal.current);
  const metric = team ? 'classes_taught' : 'classes_attended';
  const [classMedal] = pending.filter(medal => medal.metric === metric).sort((a, b) => a.target - b.target);

  return classMedal ?? pending.sort((a, b) => progress(b) - progress(a))[0] ?? null;
}

/** «Lo que sigue»: only a summary; the whole list stays in «Puntos y medallas». */
export function NextMedalCard({ summary }: { summary: RewardSummary | null | undefined }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  if (summary === undefined) {
    return <div aria-hidden className='h-44 animate-pulse rounded-3xl bg-white shadow-xl md:h-32' />;
  }

  const medal = summary ? nextMedal(summary) : null;

  if (!summary || !medal) return null;

  const isClassMedal = CLASS_METRICS.includes(medal.metric);
  const isFirst = !summary.medals.some(item => item.is_awarded && item.metric === medal.metric);
  const missing = medal.target - medal.current;
  const name = medal.has_podium
    ? `${medalName(t, medal)}, ${levelText(t, medal.level).toLowerCase()}`
    : medalName(t, medal);
  // «Tu medalla de 50» says enough only when the count never restarts and there is one level.
  const isPlainCount = medal.period === 'unlimited' && !medal.has_podium;
  const lead = !isClassMedal
    ? t('profile:nextMedal.other', { name })
    : t(`profile:nextMedal.${isFirst ? 'first' : isPlainCount ? 'classes' : 'named'}`, {
        count: missing,
        target: medal.target,
        name,
      });
  const text = medalText(t, medal, true);

  return (
    <section
      aria-label={t('profile:nextMedal.title')}
      className='grid gap-4 rounded-3xl bg-white p-5 shadow-xl md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center md:gap-5 md:px-7 md:py-6'
    >
      <MedalImage medal={medal} isPending className='size-14' />
      <div className='grid gap-2.5'>
        <p className='m-0 font-title text-[22px] leading-tight font-bold text-primary'>{lead}</p>
        <RewardsProgress label={text} current={medal.current} target={medal.target} />
        <p className='m-0 text-sm text-muted-foreground'>{text}</p>
      </div>
      <Button color='primary' size='small' onClick={() => navigate(PageURLS.profile.rewards, { viewTransition: true })}>
        {summary.balance ? t('profile:nextMedal.points', { count: summary.balance }) : t('profile:nextMedal.earn')}
      </Button>
    </section>
  );
}
