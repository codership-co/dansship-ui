import { Button } from 'polpo/components';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { ProfileDialog } from './profile-dialog';

import { SpinnerLoader } from '@components/loaders';
import { Checkbox, Input, Label } from '@components/ui';
import { type AccountDeletionPreview, type AccountDeletionResult, DansshipAPI, type DeletionMatter } from '@core/api';
import { AUTH_SESSION_KEY, PageURLS } from '@core/constants';
import { apiErrorMessage, formatCalendarDay, formatPrice, toColombiaDateKey } from '@helpers';
import { usePromise } from '@hooks';

const CODE_LENGTH = 6;

interface DeleteAccountDialogProps {
  onClose: () => void;
}

/** Deletes the own account in three steps: what is lost → code by email → done (ADR-096). */
export function DeleteAccountDialog({ onClose }: DeleteAccountDialogProps) {
  const { t } = useTranslation();
  const { response, error, isLoading, reFetch } = usePromise(() => DansshipAPI.accountDeletion.getPreview());
  const [step, setStep] = useState<'info' | 'code'>('info');
  const [accepted, setAccepted] = useState(false);
  const [code, setCode] = useState('');
  const [expiresIn, setExpiresIn] = useState(0);
  const [hasResent, setHasResent] = useState(false);
  const [busy, setBusy] = useState<'send' | 'confirm' | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [result, setResult] = useState<AccountDeletionResult | null>(null);

  const preview = response?.ok ? response.data : null;
  const isTeam = Boolean(preview?.needs_team_review);
  const isClosed = result !== null && result.status !== 'team_review';

  const sendCode = async () => {
    setBusy('send');
    setFailure(null);

    const sent = await DansshipAPI.accountDeletion.sendCode();

    setBusy(null);

    if (!sent.ok) {
      setFailure(apiErrorMessage(sent.error, t('profile:deletion.codeFailed')));

      return;
    }

    setHasResent(step === 'code');
    setExpiresIn(sent.data.expires_in_minutes);
    setCode('');
    setStep('code');
  };

  const confirm = async (event: FormEvent) => {
    event.preventDefault();

    if (busy || code.length < CODE_LENGTH) return;

    setBusy('confirm');
    setFailure(null);

    const confirmed = await DansshipAPI.accountDeletion.confirm({ code, terms_accepted: accepted });

    setBusy(null);

    if (confirmed.ok) {
      // The API already closed the session: without its mark, coming back to this page doesn't report it as expired.
      if (confirmed.data.status !== 'team_review') localStorage.removeItem(AUTH_SESSION_KEY);

      setResult(confirmed.data);
    } else {
      setFailure(apiErrorMessage(confirmed.error, t('profile:deletion.failed')));
    }
  };

  const close = () => {
    // A half-sent confirmation can't be undone by closing the window.
    if (busy === 'confirm') return;

    if (!isClosed) {
      onClose();

      return;
    }

    // Forget the closed account and start clean.
    window.dispatchEvent(new CustomEvent('auth:logout'));
    window.location.assign(PageURLS.home);
  };

  const alert = failure ? (
    <p role='alert' className='m-0 text-sm text-alert-700'>
      {failure}
    </p>
  ) : null;

  if (result) {
    const due = result.due_on ? formatCalendarDay(result.due_on, 'es') : '';
    const hasPending = result.matters.length > 0;
    const outcome = isClosed ? (hasPending ? 'pending' : 'done') : 'team';

    return (
      <ProfileDialog title={t(`profile:deletion.result.${outcome}.title`)} onClose={close}>
        <p className='m-0'>{t(`profile:deletion.result.${outcome}.text`, { due })}</p>
        {hasPending ? <PendingNote title={t('profile:deletion.stillPending')} matters={result.matters} /> : null}
        <p className='m-0 text-sm text-muted-foreground'>{t(`profile:deletion.result.${outcome}.mail`)}</p>
        <Button color='primary' fullWidth className='min-h-11' onClick={close}>
          {t(isClosed ? 'profile:deletion.goHome' : 'profile:deletion.gotIt')}
        </Button>
      </ProfileDialog>
    );
  }

  if (!preview) {
    const hasFailed = Boolean(error) || response?.ok === false;

    return (
      <ProfileDialog title={t('profile:deletion.title')} onClose={close}>
        {hasFailed && !isLoading ? (
          <div role='alert' className='grid justify-items-start gap-3'>
            <p className='m-0'>{t('profile:deletion.loadFailed')}</p>
            <Button color='primary' size='small' onClick={() => void reFetch().catch(() => undefined)}>
              {t('profile:emailPreferences.retry')}
            </Button>
          </div>
        ) : (
          <SpinnerLoader />
        )}
      </ProfileDialog>
    );
  }

  const due = preview.due_on ? formatCalendarDay(preview.due_on, 'es') : '';

  if (preview.requested_at) {
    return (
      <ProfileDialog title={t('profile:deletion.result.team.title')} onClose={close}>
        <p className='m-0'>{t('profile:deletion.alreadyAsked', { due })}</p>
        <Button color='primary' fullWidth className='min-h-11' onClick={close}>
          {t('profile:deletion.gotIt')}
        </Button>
      </ProfileDialog>
    );
  }

  if (step === 'code') {
    return (
      <ProfileDialog title={t('profile:deletion.confirmTitle')} onClose={close}>
        <form className='grid gap-6' onSubmit={event => void confirm(event)}>
          <p className='m-0'>
            <Trans
              i18nKey='profile:deletion.codeSent'
              values={{ email: preview.masked_email }}
              components={{ b: <b className='font-semibold wrap-anywhere' /> }}
            />
          </p>
          <div className='grid gap-1.5'>
            <Label htmlFor='deletion-code'>{t('profile:deletion.code')}</Label>
            <Input
              id='deletion-code'
              autoFocus
              inputMode='numeric'
              autoComplete='one-time-code'
              className='h-14 text-center text-2xl font-semibold tracking-[0.4em]'
              value={code}
              aria-describedby='deletion-code-hint'
              onChange={event => {
                setCode(event.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH));
                setFailure(null);
              }}
            />
            <p id='deletion-code-hint' role='status' className='m-0 text-sm text-muted-foreground'>
              {t(hasResent ? 'profile:deletion.codeResent' : 'profile:deletion.codeExpires', { count: expiresIn })}
            </p>
            {alert}
          </div>
          <Button
            variant='text'
            color='primary'
            size='small'
            type='button'
            className='min-h-11 justify-self-start px-0'
            isLoading={busy === 'send'}
            disabled={busy !== null}
            onClick={() => void sendCode()}
          >
            {t('profile:deletion.resend')}
          </Button>
          <Actions>
            <Button
              color='alert'
              type='submit'
              fullWidth
              className='min-h-11'
              isLoading={busy === 'confirm'}
              disabled={busy !== null || code.length < CODE_LENGTH}
            >
              {t(isTeam ? 'profile:deletion.sendRequest' : 'profile:deletion.confirm')}
            </Button>
            <Button
              variant='text'
              color='primary'
              type='button'
              fullWidth
              className='min-h-11'
              disabled={busy !== null}
              onClick={() => {
                setStep('info');
                setFailure(null);
              }}
            >
              {t('profile:deletion.back')}
            </Button>
          </Actions>
        </form>
      </ProfileDialog>
    );
  }

  return (
    <ProfileDialog title={t('profile:deletion.title')} onClose={close}>
      <p className='m-0'>{t(isTeam ? 'profile:deletion.leadTeam' : 'profile:deletion.lead')}</p>
      <section aria-labelledby='deletion-loses'>
        <Heading id='deletion-loses'>{t('profile:deletion.losesTitle')}</Heading>
        <Losses preview={preview} />
        <p className='m-0 mt-2 text-sm text-muted-foreground'>{t('profile:deletion.noRefund')}</p>
      </section>
      {preview.matters.length ? (
        <PendingNote
          title={t('profile:deletion.pendingTitle')}
          matters={preview.matters}
          due={due ? t('profile:deletion.due', { due }) : undefined}
        />
      ) : null}
      <section aria-labelledby='deletion-data'>
        <Heading id='deletion-data'>{t('profile:deletion.dataTitle')}</Heading>
        <p className='m-0 text-sm text-muted-foreground'>{t('profile:deletion.data')}</p>
      </section>
      <div className='flex min-h-11 items-start gap-3'>
        <Checkbox
          id='deletion-terms'
          className='mt-0.5 size-5'
          checked={accepted}
          onCheckedChange={value => setAccepted(value === true)}
        />
        <Label htmlFor='deletion-terms' className='text-sm leading-snug font-normal'>
          <span>
            <Trans
              i18nKey='profile:deletion.terms'
              components={{
                LinkTerms: (
                  <a
                    target='_blank'
                    rel='noreferrer'
                    href={PageURLS.legalAccountDeletionTerms}
                    className='font-semibold text-primary underline underline-offset-4'
                  />
                ),
              }}
            />
          </span>
        </Label>
      </div>
      {alert}
      <Actions>
        <Button
          color='alert'
          fullWidth
          className='min-h-11'
          isLoading={busy === 'send'}
          disabled={!accepted || busy !== null}
          onClick={() => void sendCode()}
        >
          {t('profile:deletion.continue')}
        </Button>
        <Button variant='text' color='primary' fullWidth className='min-h-11' onClick={close}>
          {t('profile:deletion.keep')}
        </Button>
      </Actions>
    </ProfileDialog>
  );
}

function Actions({ children }: { children: ReactNode }) {
  return <div className='grid gap-2 border-t border-border pt-4'>{children}</div>;
}

function Heading({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h3 id={id} className='m-0 mb-1 font-main text-[15px] leading-snug font-semibold tracking-normal'>
      {children}
    </h3>
  );
}

function PendingNote({ title, matters, due }: { title: string; matters: Array<DeletionMatter>; due?: string }) {
  const { t } = useTranslation();

  return (
    <section className='grid gap-1 rounded-xl border border-tertiary-200 bg-tertiary-50 px-4 py-3.5'>
      <Heading>{title}</Heading>
      {matters.map(({ code }) => (
        <p key={code} className='m-0 text-sm'>
          {t(`profile:deletion.matters.${code}`)}
        </p>
      ))}
      {due ? <p className='m-0 text-sm text-muted-foreground'>{due}</p> : null}
    </section>
  );
}

function Losses({ preview }: { preview: AccountDeletionPreview }) {
  const { t } = useTranslation();
  const { plans, points, medals, bookings, unclaimed_gifts: gifts, wallet_balance: wallet, minors } = preview;
  const none = t('profile:deletion.loses.none');
  const balance = Number(wallet);

  const rows: Array<{ label: string; value: string } | false> = [
    ...(plans.length
      ? plans.map(plan => ({
          label: plan.name,
          value:
            plan.remaining_classes === null
              ? t('profile:deletion.loses.unlimited')
              : t('profile:deletion.loses.classes', { count: plan.remaining_classes }),
        }))
      : [{ label: t('profile:deletion.loses.plan'), value: t('profile:deletion.loses.noPlan') }]),
    balance > 0 && { label: t('profile:deletion.loses.wallet'), value: formatPrice(balance, 'COP') },
    {
      label: t('profile:deletion.loses.rewards'),
      value: [
        t('profile:deletion.loses.points', { count: points }),
        medals > 0 && t('profile:deletion.loses.medals', { count: medals }),
      ]
        .filter(Boolean)
        .join(' · '),
    },
    {
      label: t('profile:deletion.loses.bookings'),
      value:
        bookings.length === 1
          ? t('profile:deletion.loses.booking', {
              day: formatCalendarDay(toColombiaDateKey(bookings[0].start_time), 'es'),
            })
          : bookings.length
            ? t('profile:deletion.loses.manyBookings', { total: bookings.length })
            : none,
    },
    gifts > 0 && {
      label: t('profile:deletion.loses.gifts'),
      value: t('profile:deletion.loses.giftCount', { count: gifts }),
    },
    minors.length > 0 && {
      label: t('profile:deletion.loses.minors'),
      value: t('profile:deletion.loses.minorNames', { names: minors.join(', ') }),
    },
  ];

  return (
    <dl className='m-0 divide-y divide-border'>
      {rows
        .filter(row => row !== false)
        .map(({ label, value }, index) => (
          <div key={index} className='flex items-baseline justify-between gap-4 py-2.5'>
            <dt className='min-w-0 font-normal wrap-anywhere'>{label}</dt>
            <dd className='m-0 max-w-[55%] text-right font-semibold wrap-anywhere'>{value}</dd>
          </div>
        ))}
    </dl>
  );
}
