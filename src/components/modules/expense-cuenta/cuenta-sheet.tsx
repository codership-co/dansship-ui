import { Trans, useTranslation } from 'react-i18next';

import { Logotype } from '@components/svg';

import type { CuentaDraft } from './cuenta-draft';
import type { CuentaLinkView } from '@core/api';

const ASSETS = '/assets/cuenta-de-cobro';

interface CuentaSheetProps {
  cuenta: CuentaLinkView;
  draft: CuentaDraft;
  signatureUrl: string | null;
}

/**
 * The cuenta de cobro as the PDF will look: the letterhead and texts of payroll
 * (`cuenta_de_cobro_fixed.html` in the API), with the description of the expense as its concept.
 */
export function CuentaSheet({ cuenta, draft, signatureUrl }: CuentaSheetProps) {
  const { t } = useTranslation();
  const name = draft.name.trim();
  const document = [cuenta.document_type, cuenta.document_number].filter(Boolean).join('. ');
  // The saved account is never shown whole here; the PDF has it complete.
  const account = draft.account
    ? {
        type: draft.account.account_type,
        bank: draft.account.bank_name?.trim(),
        number: draft.account.account_number.trim(),
      }
    : {
        type: cuenta.account?.account_type ?? 'savings',
        bank: cuenta.account?.bank_name,
        number: `••••${cuenta.account?.account_number_end ?? ''}`,
      };

  return (
    <article className='overflow-hidden border border-border bg-white text-center text-xs leading-relaxed text-[#1a1a1a] shadow-sm sm:text-sm'>
      <img src={`${ASSETS}/header-wave.svg`} alt='' className='block aspect-[216/28] w-full' />
      <div className='grid gap-2 break-words px-5 pt-6 pb-10 sm:px-10'>
        <h2 className='m-0 text-base font-bold sm:text-lg'>{t('payments:cuentaLink.review.heading')}</h2>
        <Logotype className='mx-auto mt-2 h-auto w-44 text-primary sm:w-52' />
        {cuenta.company_nit ? <p className='m-0'>NIT {cuenta.company_nit}</p> : null}
        <p className='m-0'>
          {t('payments:cuentaLink.review.date')} <strong>{cuenta.generation_date}</strong>
        </p>
        <p className='m-0 mt-5'>
          {t('payments:cuentaLink.review.owes')} <strong>{name}</strong> {document}
        </p>
        <p className='m-0'>
          {t('payments:cuentaLink.review.sum')} <strong>{cuenta.amount_clause}</strong>
        </p>
        <p className='m-0'>
          {t('payments:cuentaLink.review.concept')} {cuenta.concept}.
        </p>
        <p className='m-0 mt-5'>
          <Trans
            i18nKey={`payments:cuentaLink.review.payTo.${account.type}`}
            values={{ bank: account.bank, number: account.number }}
            // React already escapes what it renders.
            tOptions={{ interpolation: { escapeValue: false } }}
            components={{ b: <strong /> }}
          />
        </p>
        <p className='m-0 mt-5'>{t('payments:cuentaLink.review.regards')}</p>
        {signatureUrl ? (
          <img
            src={signatureUrl}
            alt={t('payments:cuentaLink.review.signature')}
            className='mx-auto max-h-24 max-w-32 object-contain'
          />
        ) : (
          <span aria-hidden className='mx-auto mt-8 w-48 border-b border-current' />
        )}
        <p className='m-0'>
          <strong>{name}</strong>
        </p>
        <p className='m-0'>{document}</p>
      </div>
      <div className='relative'>
        <img src={`${ASSETS}/footer.svg`} alt='' className='block w-full' />
        <div className='absolute top-1/2 right-[3%] bottom-0 left-[29%] flex items-center justify-between gap-2 text-left text-[8px] leading-snug text-[#582f59] sm:text-[10px]'>
          <span>
            {t('payments:cuentaLink.review.company.website')}
            <br />
            {t('payments:cuentaLink.review.company.address')}
          </span>
          <span className='text-right'>
            {t('payments:cuentaLink.review.company.phone')}
            <br />
            {t('payments:cuentaLink.review.company.email')}
          </span>
        </div>
      </div>
    </article>
  );
}
