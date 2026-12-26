import { Button } from 'polpo/components';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { DansshipAPI, type IdentityMatchResult, type MatchedAccount } from '@core/api';

const MATCH_DELAY_MS = 500;
const emailSchema = z.string().trim().email();

/** `idle`: nothing to check yet; `checking`, `failed` and a found account keep saving on hold. */
export type IdentityCheckState =
  { status: 'idle' } | { status: 'checking' } | { status: 'failed' } | { status: 'done'; result: IdentityMatchResult };

/**
 * Asks the API which account a new person would be linked to while the admin types
 * (ADR-062, addendum 2026-12-09). By email only: the simple registration has no phone.
 */
export function useIdentityMatch(email: string): IdentityCheckState {
  const [state, setState] = useState<IdentityCheckState>({ status: 'idle' });
  const trimmedEmail = email.trim();
  const canCheck = emailSchema.safeParse(trimmedEmail).success;

  useEffect(() => {
    if (!canCheck) {
      setState({ status: 'idle' });

      return;
    }

    setState({ status: 'checking' });
    let isCurrent = true;
    const timer = setTimeout(() => {
      void DansshipAPI.assistedAdmin
        .matchSimpleAccount({ email: trimmedEmail })
        .then(({ ok, data }) => {
          if (isCurrent) {
            setState(ok && data ? { status: 'done', result: data } : { status: 'failed' });
          }
        })
        .catch(() => {
          if (isCurrent) {
            setState({ status: 'failed' });
          }
        });
    }, MATCH_DELAY_MS);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [canCheck, trimmedEmail]);

  return state;
}

/**
 * Saving a new person waits while the check runs or failed, and while a found account
 * waits for the admin to use it or correct the data.
 */
export const blocksNewAccount = (state: IdentityCheckState) =>
  state.status === 'checking' ||
  state.status === 'failed' ||
  (state.status === 'done' && state.result.match !== 'none');

interface IdentityMatchNoticeProps {
  state: IdentityCheckState;
  /** What the existing account would carry: the event signup or the companion's booking. */
  subject: 'event' | 'companion' | 'class' | 'income';
  onUseAccount: (account: MatchedAccount) => void;
}

/** Shows which account the person would be linked to. */
export function IdentityMatchNotice({ state, subject, onUseAccount }: IdentityMatchNoticeProps) {
  const { t } = useTranslation('assisted');

  if (state.status === 'checking' || state.status === 'failed') {
    return (
      <p role='status' className='text-sm text-muted-foreground'>
        {t(state.status === 'checking' ? 'match.checking' : 'match.failed')}
      </p>
    );
  }

  if (state.status !== 'done' || state.result.match === 'none') {
    return null;
  }

  const { account } = state.result;

  return (
    <div
      role='alert'
      className='grid justify-items-start gap-1.5 rounded-md border border-warning-600 bg-warning-50 px-3.5 py-3 text-sm text-warning-900'
    >
      <span className='font-semibold'>{t('match.email.title')}</span>
      {account ? (
        <span>{[account.full_name, account.email, account.phone_number].filter(Boolean).join(' · ')}</span>
      ) : null}
      <span>{t(`match.email.help.${subject}`)}</span>
      {account ? (
        <Button type='button' color='primary' variant='solid' size='small' onClick={() => onUseAccount(account)}>
          {t('match.email.use')}
        </Button>
      ) : null}
    </div>
  );
}

interface IdentityCheckProps extends Omit<IdentityMatchNoticeProps, 'state'> {
  email: string;
  /** True while saving a new person must wait (see `blocksNewAccount`). */
  onBlockedChange: (blocked: boolean) => void;
}

/** Checks the typed email and shows the notice; reports when saving must wait. */
export function IdentityCheck({ email, onBlockedChange, ...noticeProps }: IdentityCheckProps) {
  const state = useIdentityMatch(email);
  const isBlocked = blocksNewAccount(state);

  useEffect(() => {
    onBlockedChange(isBlocked);
  }, [isBlocked, onBlockedChange]);

  return <IdentityMatchNotice state={state} {...noticeProps} />;
}
