import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from 'polpo/components';
import { type ReactNode, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
  SIMPLE_PERSON_DEFAULTS,
  SimplePersonFields,
  type SimplePersonValues,
  simplePersonSchema,
} from '@components/forms/simple-person-fields';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@components/ui';

import type { SimplePersonInput } from '@core/api';

/** `exists` keeps the dialog open with `existsNotice`; `failed` is reported by the caller. */
export type SimpleRegistrationOutcome = 'created' | 'exists' | 'failed';

interface SimpleRegistrationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  submitLabel: string;
  /** Locale key of the terms copy, with `<LinkTerms>` and `<LinkPrivacy>`. */
  termsI18nKey: string;
  onSubmit: (person: SimplePersonInput) => Promise<SimpleRegistrationOutcome>;
  existsNotice?: ReactNode;
  placeholders?: boolean;
  /**
   * Optional check of the typed email and phone before saving (admin: which account the
   * person would be linked to). `setSubmitBlocked(true)` keeps the submit disabled.
   */
  renderIdentityCheck?: (
    person: { email: string; phoneNumber: string },
    controls: { focusPhone: () => void; close: () => void; setSubmitBlocked: (blocked: boolean) => void },
  ) => ReactNode;
}

export function SimpleRegistrationDialog({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  termsI18nKey,
  onSubmit,
  existsNotice,
  placeholders,
  renderIdentityCheck,
}: SimpleRegistrationDialogProps) {
  const { t } = useTranslation('common');
  const [exists, setExists] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitBlocked, setSubmitBlocked] = useState(false);
  const {
    control,
    handleSubmit,
    reset,
    watch,
    setFocus,
    formState: { isValid },
  } = useForm<SimplePersonValues>({
    resolver: zodResolver(simplePersonSchema),
    mode: 'onChange',
    defaultValues: SIMPLE_PERSON_DEFAULTS,
  });

  const close = (next: boolean) => {
    if (!next) {
      reset(SIMPLE_PERSON_DEFAULTS);
      setExists(false);
      setSubmitBlocked(false);
    }

    onOpenChange(next);
  };

  const submit = handleSubmit(async values => {
    setIsSubmitting(true);

    try {
      const outcome = await onSubmit({ ...values, phone_country_code: '+57' });

      setExists(outcome === 'exists');

      if (outcome === 'created') {
        close(false);
      }
    } finally {
      setIsSubmitting(false);
    }
  });

  return (
    <Dialog open={open} onOpenChange={next => !isSubmitting && close(next)}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form id='simple-registration-form' className='grid gap-4' onSubmit={event => void submit(event)}>
          <SimplePersonFields
            control={control}
            idPrefix='simple-registration'
            termsI18nKey={termsI18nKey}
            placeholders={placeholders}
          />
          {renderIdentityCheck
            ? renderIdentityCheck(
                { email: watch('email') ?? '', phoneNumber: watch('phone_number') ?? '' },
                { focusPhone: () => setFocus('phone_number'), close: () => close(false), setSubmitBlocked },
              )
            : null}
          {exists ? existsNotice : null}
        </form>
        <DialogFooter>
          <Button color='primary' variant='outlined' type='button' onClick={() => close(false)}>
            {t('cancel')}
          </Button>
          <Button
            color='primary'
            variant='solid'
            type='submit'
            form='simple-registration-form'
            disabled={!isValid || isSubmitting || isSubmitBlocked}
            isLoading={isSubmitting}
          >
            {submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
