import { Controller, type Control } from 'react-hook-form';
import { Trans, useTranslation } from 'react-i18next';
import { z } from 'zod';

import { Checkbox, TextField } from '@components/form-fields';
import { LEGAL_DOCUMENTS } from '@core/constants';

export const simplePersonSchema = z.object({
  full_name: z.string().trim().min(1),
  email: z.string().trim().email(),
  terms_accepted: z.literal(true),
});

export type SimplePersonValues = z.infer<typeof simplePersonSchema>;

export const SIMPLE_PERSON_DEFAULTS: SimplePersonValues = {
  full_name: '',
  email: '',
  terms_accepted: false as unknown as true,
};

interface SimplePersonFieldsProps {
  control: Control<SimplePersonValues>;
  /** Keeps ids unique when the fields appear twice on a page. */
  idPrefix: string;
  /**
   * Locale key of the terms checkbox copy (the person accepts for themselves or the admin ticks it
   * when helping). It wraps the two documents in `<LinkTerms>` and `<LinkPrivacy>`, which open them.
   */
  termsI18nKey: string;
  placeholders?: boolean;
}

/**
 * Name and email plus the terms checkbox: the data every simple registration asks for. No phone since
 * the guest checkout (ADR-062, addendum 2026-12-09): an account is found by email only.
 */
export function SimplePersonFields({ control, idPrefix, termsI18nKey, placeholders = false }: SimplePersonFieldsProps) {
  const { t } = useTranslation('common');

  return (
    <>
      <TextField
        control={control}
        name='full_name'
        id={`${idPrefix}-name`}
        label={t('simplePerson.fullName')}
        placeholder={placeholders ? t('simplePerson.fullNamePlaceholder') : undefined}
        autoComplete='name'
      />
      <TextField
        control={control}
        name='email'
        id={`${idPrefix}-email`}
        type='email'
        label={t('simplePerson.email')}
        placeholder={placeholders ? t('simplePerson.emailPlaceholder') : undefined}
        autoComplete='email'
      />
      <Controller
        control={control}
        name='terms_accepted'
        render={({ field }) => (
          <Checkbox
            id={`${idPrefix}-terms`}
            name='terms_accepted'
            label={
              // One element, so the label's flex layout doesn't split the sentence.
              <span>
                <Trans
                  i18nKey={termsI18nKey}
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
            }
            checked={field.value === true}
            onChange={event => field.onChange(event.target.checked)}
          />
        )}
      />
    </>
  );
}
