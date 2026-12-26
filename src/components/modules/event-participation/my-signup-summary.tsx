import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { ActStatusBadge } from './act-status-badge';
import { MyFileAnswer } from './my-file-answer';
import { SignupStatusBadge } from './signup-status-badge';

import { SectionHeading } from '@components/containers';
import { answerText, bogotaDeadlineLabel, type MySignup, type SignupAnswerView } from '@core/api';
import { PageURLS } from '@core/constants';
import { buildStudioWhatsAppLink, formatDateTime } from '@helpers';

import type { Translate } from '@core/translate.types';

function statusMessage(signup: MySignup, t: Translate) {
  if (signup.status === 'not_approved') return t('eventos:participation.mine.notApproved');

  // Only when the deadline really passed: a paid signup is not editable by status, yet its deadline may be ahead.
  const deadlinePassed = Boolean(signup.edits_close_at) && new Date(signup.edits_close_at as string) <= new Date();

  if (!signup.editable && signup.status !== 'approved' && deadlinePassed) {
    return t('eventos:participation.mine.closed', { date: bogotaDeadlineLabel(signup.edits_close_at) });
  }

  if (signup.status === 'approved') return t('eventos:participation.mine.approved');

  return t('eventos:participation.mine.inReview');
}

/** Her answers, read-only: a file can be opened (and replaced while its window is open). */
function MyAnswerItems({
  signup,
  answers,
  actId = null,
}: {
  signup: MySignup;
  answers: Array<SignupAnswerView>;
  actId?: string | null;
}) {
  const { t } = useTranslation();

  return answers.map(item =>
    item.kind === 'file' ? (
      <MyFileAnswer
        key={item.key}
        signupId={signup.id}
        participantTypeId={signup.participant_type_id}
        answer={item}
        actId={actId}
      />
    ) : (
      <div key={item.key} className='grid gap-0.5'>
        <dt className='text-xs font-semibold text-muted-foreground'>{item.label}</dt>
        <dd className='m-0 text-sm break-words whitespace-pre-wrap'>{answerText(item.value, t)}</dd>
      </div>
    ),
  );
}

/** «Tus números»: each act with its own status and what she sent for it. */
function MyActs({ signup }: { signup: MySignup }) {
  const { t } = useTranslation();
  const acts = signup.acts ?? [];

  return (
    <section className='grid gap-3' aria-labelledby='my-acts-title'>
      <h2 id='my-acts-title' className='m-0 text-base font-semibold'>
        {t('eventos:participation.acts.title', { count: acts.length })}
      </h2>
      {acts.map(act => (
        <article key={act.id} className='grid gap-2 rounded-[14px] border border-border bg-white p-4'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <p className='m-0 text-sm font-semibold'>
              {act.title
                ? t('eventos:participation.acts.numberTitle', { number: act.number, title: act.title })
                : t('eventos:participation.acts.number', { number: act.number })}
            </p>
            <ActStatusBadge status={act.status} />
          </div>
          {act.status === 'not_approved' ? (
            <p className='m-0 text-xs text-muted-foreground'>{t('eventos:participation.acts.finalNotApproved')}</p>
          ) : null}
          <details className='group'>
            <summary className='cursor-pointer text-sm font-semibold text-primary'>
              {t('eventos:participation.acts.viewSent')}
            </summary>
            <dl className='m-0 mt-3 grid gap-3'>
              <MyAnswerItems signup={signup} answers={act.answers} actId={act.id} />
            </dl>
          </details>
        </article>
      ))}
      {signup.editable ? (
        <p className='m-0 text-xs text-muted-foreground'>{t('eventos:participation.acts.mineHint')}</p>
      ) : null}
    </section>
  );
}

/** "Tu inscripción": what she sent, its status and "Editar inscripción" until the type's edit deadline. */
export function MySignupSummary({ signup }: { signup: MySignup }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const editsLabel = bogotaDeadlineLabel(signup.edits_close_at);
  const hasActs = Boolean(signup.allows_multiple_acts) && (signup.acts?.length ?? 0) > 0;
  // With acts, a signup not approved can still take a new act until the edit deadline.
  const showEdit = signup.status !== 'not_approved' || (hasActs && signup.editable);

  return (
    <div className='grid gap-5'>
      <div className='grid gap-1'>
        <Link className='text-sm font-semibold text-primary' to={PageURLS.profile.bookings} viewTransition>
          {t('eventos:participation.mine.back')}
        </Link>
        <SectionHeading
          className='mb-0'
          title={t('eventos:participation.mine.title')}
          subtitle={[signup.event_name, formatDateTime(signup.starts_at, 'es'), signup.place_label]
            .filter(Boolean)
            .join(' · ')}
        />
      </div>
      <section className='grid gap-2 rounded-[14px] border border-border bg-white p-4'>
        <SignupStatusBadge status={signup.status} />
        <p className='m-0 text-sm'>{statusMessage(signup, t)}</p>
      </section>
      {hasActs ? <MyActs signup={signup} /> : null}
      <section className='grid gap-3 rounded-[14px] border border-border bg-white p-4'>
        <h2 className='m-0 text-base font-semibold'>{t('eventos:participation.mine.sent')}</h2>
        <dl className='m-0 grid gap-3'>
          <MyAnswerItems signup={signup} answers={signup.answers} />
          {signup.members.length > 0 ? (
            <div className='grid gap-0.5'>
              <dt className='text-xs font-semibold text-muted-foreground'>{t('eventos:participation.mine.members')}</dt>
              <dd className='m-0 text-sm'>
                {signup.members
                  .map(member =>
                    member.is_minor
                      ? t('eventos:participation.mine.minorMember', { name: member.full_name })
                      : member.full_name,
                  )
                  .join(', ')}
              </dd>
            </div>
          ) : null}
          {signup.donations.length > 0 ? (
            <div className='grid gap-0.5'>
              <dt className='text-xs font-semibold text-muted-foreground'>
                {t('eventos:participation.mine.donations')}
              </dt>
              <dd className='m-0 text-sm'>{signup.donations.join(', ')}</dd>
            </div>
          ) : null}
        </dl>
      </section>
      {showEdit ? (
        <div className='grid justify-items-end gap-2'>
          {signup.editable && editsLabel ? (
            <p className='m-0 text-sm text-muted-foreground'>
              {t('eventos:participation.form.editUntil', { date: editsLabel })}
            </p>
          ) : null}
          <Button
            type='button'
            variant='solid'
            color='primary'
            disabled={!signup.editable}
            onClick={() => navigate(PageURLS.profile.signupEdit(signup.id), { viewTransition: true })}
          >
            {t(hasActs ? 'eventos:participation.acts.editWithActs' : 'eventos:participation.mine.edit')}
          </Button>
        </div>
      ) : (
        <p className='m-0 text-sm text-muted-foreground'>
          <a
            className='font-semibold text-primary'
            href={buildStudioWhatsAppLink()}
            target='_blank'
            rel='noopener noreferrer'
          >
            {t('eventos:participation.card.contact')}
          </a>
        </p>
      )}
    </div>
  );
}
