import { Button } from 'polpo/components';
import { cn } from 'polpo/helpers';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { DansshipAPI, type IdentityMatchResult, type MatchedAccount } from '@core/api';

const MATCH_DELAY_MS = 500;
const MIN_PHONE_DIGITS = 7;
const emailSchema = z.string().trim().email();

/** `idle`: nothing to check yet; `checking`, `failed` and a found account keep saving on hold. */
export type IdentityCheckState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'failed' }
  | { status: 'done'; result: IdentityMatchResult };

/**
 * Asks the API which account a new person would be linked to while the admin types
 * (ADR-062, addendum 2026-12-09).
 */
export function useIdentityMatch(email: string, phoneNumber: string): IdentityCheckState {
  const [state, setState] = useState<IdentityCheckState>({ status: 'idle' });
  const trimmedEmail = email.trim();
  const phoneDigits = phoneNumber.replace(/\D/g, '');
  const canCheck = emailSchema.safeParse(trimmedEmail).success && phoneDigits.length >= MIN_PHONE_DIGITS;

  useEffect(() => {
    if (!canCheck) {
      setState({ status: 'idle' });

      return;
    }

    setState({ status: 'checking' });
    let isCurrent = true;
    const timer = setTimeout(() => {
      void DansshipAPI.assistedAdmin
        .matchSimpleAccount({ email: trimmedEmail, phone_country_code: '+57', phone_number: phoneDigits })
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
  }, [canCheck, phoneDigits, trimmedEmail]);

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
  subject: 'event' | 'companion';
  onUseAccount: (account: MatchedAccount) => void;
  onFixPhone: () => void;
}

/** Shows which account the person would be linked to; stronger when only the phone matches. */
export function IdentityMatchNotice({ state, subject, onUseAccount, onFixPhone }: IdentityMatchNoticeProps) {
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

  const { account, match } = state.result;
  const isPhoneOnly = match === 'phone_only';
  const kind = match === 'conflict' ? 'conflict' : isPhoneOnly ? 'phone' : 'email';

  return (
    <div
      role='alert'
      className={cn(
        'grid justify-items-start gap-1.5 rounded-md border border-warning-600 bg-warning-50 px-3.5 py-3 text-sm text-warning-900',
        isPhoneOnly && 'border-2 border-alert-600',
      )}
    >
      <span className='font-semibold'>{t(`match.${kind}.title`)}</span>
      {account ? (
        <span>{[account.full_name, account.email, account.phone_number].filter(Boolean).join(' · ')}</span>
      ) : null}
      <span>{t(`match.${kind}.help.${subject}`)}</span>
      {account ? (
        <div className='flex flex-wrap gap-2'>
          <Button type='button' color='primary' variant='solid' size='small' onClick={() => onUseAccount(account)}>
            {t(`match.${kind}.use`)}
          </Button>
          {isPhoneOnly ? (
            <Button type='button' color='primary' variant='outlined' size='small' onClick={onFixPhone}>
              {t('match.phone.fix')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

interface IdentityCheckProps extends Omit<IdentityMatchNoticeProps, 'state'> {
  email: string;
  phoneNumber: string;
  /** True while saving a new person must wait (see `blocksNewAccount`). */
  onBlockedChange: (blocked: boolean) => void;
}

/** Checks the typed email and phone and shows the notice; reports when saving must wait. */
export function IdentityCheck({ email, phoneNumber, onBlockedChange, ...noticeProps }: IdentityCheckProps) {
  const state = useIdentityMatch(email, phoneNumber);
  const isBlocked = blocksNewAccount(state);

  useEffect(() => {
    onBlockedChange(isBlocked);
  }, [isBlocked, onBlockedChange]);

  return <IdentityMatchNotice state={state} {...noticeProps} />;
}
