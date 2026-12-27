import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { attemptsLeft, cuentaErrorCode, DOCUMENT_MISMATCH } from './cuenta-errors';

import { Input, Label } from '@components/ui';

interface CuentaAccessStepProps {
  /** Returns the error, or null when it opened. */
  onOpen: (document: string) => Promise<unknown>;
  onFail: (error: unknown) => void;
}

/** Nothing is shown until the person types their document. */
export function CuentaAccessStep({ onOpen, onFail }: CuentaAccessStepProps) {
  const { t } = useTranslation();
  const [document, setDocument] = useState('');
  const [left, setLeft] = useState(0);
  const [isOpening, setIsOpening] = useState(false);

  const open = async () => {
    setIsOpening(true);

    const error = await onOpen(document.trim());

    setIsOpening(false);

    if (!error) return;

    if (cuentaErrorCode(error) === DOCUMENT_MISMATCH) {
      setLeft(attemptsLeft(error));
      setDocument('');
    } else {
      onFail(error);
    }
  };

  return (
    <form
      className='grid gap-5'
      onSubmit={event => {
        event.preventDefault();

        if (document.trim() && !isOpening) void open();
      }}
    >
      <div className='grid gap-2'>
        <h1 className='m-0 text-2xl font-semibold text-primary'>{t('payments:cuentaLink.access.title')}</h1>
        <p className='m-0'>{t('payments:cuentaLink.access.text')}</p>
      </div>
      <div className='grid gap-1.5'>
        <Label htmlFor='cuenta-access-document'>{t('payments:cuentaLink.access.document')}</Label>
        <Input
          id='cuenta-access-document'
          autoComplete='off'
          maxLength={64}
          aria-invalid={left > 0}
          aria-describedby={left > 0 ? 'cuenta-access-error' : undefined}
          value={document}
          onChange={event => setDocument(event.target.value)}
        />
        {left > 0 ? (
          <p id='cuenta-access-error' role='alert' className='m-0 text-sm text-alert'>
            {t('payments:cuentaLink.access.mismatch', { count: left })}
          </p>
        ) : null}
      </div>
      <Button color='primary' variant='solid' type='submit' disabled={!document.trim() || isOpening}>
        {t('payments:cuentaLink.access.continue')}
      </Button>
    </form>
  );
}
