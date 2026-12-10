import { Trans, useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';

import { EVENT_CARD } from './signup-styles';

import { Checkbox, Input, Label } from '@components/ui';
import { LEGAL_DOCUMENTS, PageURLS } from '@core/constants';
import { cn } from '@helpers';

import type { GuestBuyerDraft } from './guest-buyer';

interface GuestBuyerFieldsProps {
  buyer: GuestBuyerDraft;
  onChange: (buyer: GuestBuyerDraft) => void;
  errors: Partial<Record<keyof GuestBuyerDraft, string>>;
}

/** "¿Quién asiste?": name and email of whoever buys without a session (no phone, no password). */
export function GuestBuyerFields({ buyer, onChange, errors }: GuestBuyerFieldsProps) {
  const { t } = useTranslation();

  return (
    <section className={cn('grid gap-3 p-4 sm:p-5', EVENT_CARD)}>
      <div className='grid gap-0.5'>
        <h3 className='m-0 text-base font-semibold'>{t('eventos:guest.whoTitle')}</h3>
        <p className='m-0 text-xs text-muted-foreground'>{t('eventos:guest.whoHint')}</p>
      </div>
      <div className='grid gap-3 sm:grid-cols-2'>
        <div className='grid gap-1.5'>
          <Label htmlFor='guest-name'>{t('eventos:guest.fullName')} *</Label>
          <Input
            id='guest-name'
            value={buyer.full_name}
            maxLength={150}
            autoComplete='name'
            aria-invalid={Boolean(errors.full_name)}
            onChange={change => onChange({ ...buyer, full_name: change.target.value })}
          />
          {errors.full_name ? (
            <small className='text-alert-600' role='alert'>
              {errors.full_name}
            </small>
          ) : null}
        </div>
        <div className='grid gap-1.5'>
          <Label htmlFor='guest-email'>{t('eventos:guest.email')} *</Label>
          <Input
            id='guest-email'
            type='email'
            value={buyer.email}
            maxLength={255}
            autoComplete='email'
            aria-invalid={Boolean(errors.email)}
            onChange={change => onChange({ ...buyer, email: change.target.value })}
          />
          {errors.email ? (
            <small className='text-alert-600' role='alert'>
              {errors.email}
            </small>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** «¿Tienes cuenta Dansship? Inicia sesión para tu precio de comunidad.» It comes back to this form. */
export function GuestLoginHint() {
  const location = useLocation();

  return (
    <p className='m-0 text-sm text-muted-foreground'>
      <Trans
        i18nKey='eventos:guest.haveAccount'
        components={{
          Login: <Link className='font-semibold text-primary' to={PageURLS.auth.login} state={{ from: location }} />,
        }}
      />
    </p>
  );
}

interface GuestLegalCheckProps {
  accepted: boolean;
  onAcceptedChange: (accepted: boolean) => void;
}

/** Dansship's terms and data policy (Ley 1581), accepted by a guest before her purchase is saved. */
export function GuestLegalCheck({ accepted, onAcceptedChange }: GuestLegalCheckProps) {
  return (
    <label
      htmlFor='guest-legal-terms'
      className={cn(
        'flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] px-4 py-3.5',
        accepted ? 'border-primary bg-primary/5' : 'border-border bg-white',
      )}
    >
      <Checkbox
        id='guest-legal-terms'
        className='mt-0.5'
        checked={accepted}
        onCheckedChange={value => onAcceptedChange(value === true)}
      />
      <span>
        <Trans
          i18nKey='eventos:guest.legalTerms'
          components={{
            LinkTerms: (
              <a
                target='_blank'
                href={LEGAL_DOCUMENTS.termsOfService}
                className='text-info underline'
                rel='noreferrer'
              />
            ),
            LinkPrivacy: (
              <a
                target='_blank'
                href={LEGAL_DOCUMENTS.privacyPolicy}
                className='text-info underline'
                rel='noreferrer'
              />
            ),
          }}
        />
      </span>
    </label>
  );
}
