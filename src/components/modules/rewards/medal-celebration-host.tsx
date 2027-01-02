import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';

import { isGiftPopupQuiet } from '../gifts/gift-popup-routes';

import { MedalCelebrationDialog } from './medal-celebration-dialog';
import { newMedalDetail } from './reward-text';
import { ShareAchievementDialog, type Achievement } from './share-achievement-dialog';

import { useAuth } from '@contexts';
import { DansshipAPI, type NewRewardMedal, type User } from '@core/api';
import { PageURLS } from '@core/constants';
import { RESUME_REVALIDATE, usePromise } from '@hooks';

interface MedalCelebrationHostProps {
  /** Something else has the person's attention: wait, even if already open. */
  isBlocked: boolean;
  /** True while surveys must wait: the medals are being looked up, are pending or were shown this visit. */
  onPriorityChange: (hasPriority: boolean) => void;
}

/** Celebrates, once each, the medals won since the last visit, on any screen (ADR-099). */
export function MedalCelebrationHost(props: MedalCelebrationHostProps) {
  const { ready, isAuthenticated, user } = useAuth();

  return ready && isAuthenticated && user?.onboardingCompleted ? (
    <PersonMedals key={String(user.id)} name={calledName(user)} {...props} />
  ) : null;
}

/** How the person likes to be called; without that, only the first name. */
const calledName = ({ displayName, fullName, name }: User): string =>
  displayName && displayName !== fullName ? displayName : (fullName ?? name).split(' ')[0];

function PersonMedals({ name, isBlocked, onPriorityChange }: MedalCelebrationHostProps & { name: string }) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { response, error } = usePromise(() => DansshipAPI.rewards.getNewMedals(), true, [], RESUME_REVALIDATE);
  const [seenIds, setSeenIds] = useState<Array<string>>([]);
  const [shared, setShared] = useState<{ achievement: Achievement; referralCode: string | null } | null>(null);
  const medals = response?.ok ? response.data : [];
  const pending = medals.filter(medal => !seenIds.includes(medal.award_id));
  const medal = pending.at(0);
  const isAnswered = Boolean(response || error);
  const hasPriority = !isAnswered || Boolean(medal) || seenIds.length > 0;
  const isHidden = isBlocked || shared !== null || isGiftPopupQuiet(location);

  useEffect(() => {
    onPriorityChange(hasPriority);
  }, [hasPriority, onPriorityChange]);

  /** If this fails, they are celebrated again on another visit. */
  const markSeen = (seen: Array<NewRewardMedal>) => {
    const ids = seen.map(item => item.award_id);

    setSeenIds(current => [...current, ...ids]);
    void DansshipAPI.rewards.markMedalsSeen(ids).catch(() => undefined);
  };

  const share = (item: NewRewardMedal) => {
    setShared({
      achievement: {
        title: item.name,
        detail: newMedalDetail(t, item) || t('rewards:share.medalDetail'),
        medal: item,
      },
      referralCode: item.referral_code,
    });
    markSeen([item]);
  };

  return (
    <>
      {medal ? (
        <MedalCelebrationDialog
          medal={medal}
          isOpen={!isHidden}
          position={medals.length - pending.length + 1}
          total={medals.length}
          onShare={() => share(medal)}
          onNext={() => markSeen([medal])}
          onSeeMedals={() => {
            markSeen(pending);
            navigate(PageURLS.profile.rewards, { viewTransition: true });
          }}
          onClose={() => markSeen(pending)}
        />
      ) : null}
      <ShareAchievementDialog
        achievement={shared?.achievement ?? null}
        name={name}
        referralCode={shared?.referralCode ?? null}
        onClose={() => setShared(null)}
      />
    </>
  );
}
