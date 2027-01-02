import { type ChangeEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuCamera } from 'react-icons/lu';
import { toast } from 'sonner';

import { GoalDialog } from './goal-dialog';

import { useAuth } from '@contexts';
import { type GoalPayload, PaymentProofContentTypesList, type PersonGoal } from '@core/api';
import { GOALS_OPTIONS } from '@core/constants';
import { cn, goalSentence, OWN_GOAL, sizedImage } from '@helpers';

/** A sentence longer than this takes the smaller title. */
const LONG_SENTENCE = 34;

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join('');
}

interface ProfileHeroProps {
  /** «En Dansship desde agosto de 2026». */
  since: string;
  /** Undefined while it loads. */
  goal: PersonGoal | null | undefined;
  isSavingGoal: boolean;
  onChooseGoal: (goal: GoalPayload) => Promise<boolean>;
}

/** Who they are and why they dance, in large (ADR-093). */
export function ProfileHero({ since, goal, isSavingGoal, onChooseGoal }: ProfileHeroProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [draft, setDraft] = useState<GoalPayload | null>(null);

  if (!user) return null;

  const name = user.displayName || user.fullName || user.name;
  const sentence = goal ? goalSentence(t, goal) : '';

  const chooseFromList = (option: GoalPayload['option']) => {
    if (option === OWN_GOAL) {
      setDraft({ option });

      return;
    }

    void onChooseGoal({ option });
  };

  return (
    <section className='relative overflow-hidden bg-primary text-white' data-sentry-mask>
      <img
        src='/assets/images/bg-girl.png'
        alt=''
        className='pointer-events-none absolute top-16 -right-10 h-[330px] opacity-30 md:top-24 md:right-[7%] md:h-[430px] md:opacity-85'
      />
      <div className='relative mx-auto grid max-w-5xl gap-5 px-4 pt-28 pb-24 md:gap-7 md:pt-36 md:pb-32'>
        <div className='flex items-center gap-3.5'>
          <ProfilePhotoButton name={name} />
          <div className='min-w-0'>
            <p className='m-0 text-base font-semibold wrap-anywhere'>{name}</p>
            <p className='m-0 text-sm text-secondary-300'>{since}</p>
          </div>
        </div>

        {goal === undefined ? (
          <div aria-hidden className='h-28 max-w-sm animate-pulse rounded-2xl bg-white/10' />
        ) : goal ? (
          <div className='grid justify-items-start gap-1'>
            <h1
              className={cn(
                'm-0 max-w-[12ch] font-title text-[46px] leading-[1.1] font-bold tracking-normal text-balance text-white wrap-anywhere md:text-7xl',
                sentence.length > LONG_SENTENCE && 'max-w-[18ch] text-[34px] leading-[1.15] md:text-5xl',
              )}
            >
              {sentence}
            </h1>
            <button
              type='button'
              className='min-h-11 cursor-pointer text-sm font-semibold text-tertiary underline underline-offset-4'
              onClick={() => setDraft({ option: goal.option, custom_text: goal.custom_text })}
            >
              {t('profile:goal.change')}
            </button>
          </div>
        ) : (
          <div className='grid gap-4'>
            <h1 className='m-0 max-w-[11ch] font-title text-[46px] leading-[1.1] font-bold tracking-normal text-balance text-white md:text-7xl'>
              {t('profile:goal.question')}
            </h1>
            <div className='flex max-w-xl flex-wrap gap-2'>
              {GOALS_OPTIONS.map(option => (
                <button
                  key={option.value}
                  type='button'
                  disabled={isSavingGoal}
                  className='min-h-11 cursor-pointer rounded-full border border-current bg-primary px-4 py-2 text-left text-sm font-semibold hover:bg-primary-700 disabled:opacity-60'
                  onClick={() => chooseFromList(option.value as GoalPayload['option'])}
                >
                  {t(option.label)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {draft ? (
        <GoalDialog goal={draft} isSaving={isSavingGoal} onSave={onChooseGoal} onClose={() => setDraft(null)} />
      ) : null}
    </section>
  );
}

/** The photo, or the initials without one. Tapping it chooses another. */
function ProfilePhotoButton({ name }: { name: string }) {
  const { t } = useTranslation();
  const { user, uploadProfilePhoto } = useAuth();
  const [isUploading, setIsUploading] = useState(false);
  const photo = sizedImage(
    user?.avatar || user?.instructorProfile?.photoUrl,
    user?.avatarSizes ?? user?.instructorProfile?.photoSizes,
    'small',
  );

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];

    if (!file) return;

    if (!PaymentProofContentTypesList.some(type => type === file.type)) {
      toast.error(t('payments:proofInvalidTypeTitle'));
      input.value = '';

      return;
    }

    setIsUploading(true);
    await uploadProfilePhoto(file);
    setIsUploading(false);
    input.value = '';
  };

  return (
    <label
      className={cn(
        'relative m-0 grid size-15 flex-none cursor-pointer place-items-center rounded-full bg-tertiary text-primary focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-white',
        isUploading && 'pointer-events-none animate-pulse',
      )}
      data-sentry-block
    >
      {photo ? (
        <img src={photo} alt='' className='absolute inset-0 size-full rounded-full object-cover' />
      ) : (
        <span aria-hidden className='font-title text-[26px] leading-none font-bold'>
          {initials(name)}
        </span>
      )}
      <span
        aria-hidden
        className='absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full bg-white shadow-sm'
      >
        <LuCamera className='size-4' />
      </span>
      <input
        type='file'
        aria-label={t('profile:changePhoto')}
        className='sr-only'
        accept={PaymentProofContentTypesList.join(',')}
        disabled={isUploading}
        onChange={event => void upload(event)}
      />
    </label>
  );
}
