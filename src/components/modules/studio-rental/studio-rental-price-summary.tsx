import { useTranslation } from 'react-i18next';

import { formatPrice } from '@helpers';

import type { PaymentPreviewMappedResponse, RentalPaymentOption } from '@core/api';

interface StudioRentalPriceSummaryProps {
  preview: PaymentPreviewMappedResponse;
  paymentOption: RentalPaymentOption;
}

/** Rental amounts exactly as the API priced them (the wallet is already applied to what is due now). */
export function StudioRentalPriceSummary({ preview, paymentOption }: StudioRentalPriceSummaryProps) {
  const { t } = useTranslation();

  return (
    <div className='space-y-2 rounded-xl bg-[hsl(var(--surface-container-highest))] p-4 text-sm'>
      <p>
        {t('studioRental:browse.baseAmount')}: {formatPrice(preview.base_amount, 'COP')}
      </p>
      <p>
        {t('studioRental:browse.taxAmount')}: {formatPrice(preview.tax_amount, 'COP')}
      </p>
      <p>
        {t('studioRental:browse.finalPrice')}: {formatPrice(preview.final_price, 'COP')}
      </p>
      {paymentOption === 'fifty_fifty' ? (
        <>
          <p className='pt-2 text-base font-semibold'>
            {t('studioRental:browse.dueNow')}: {formatPrice(preview.amount_to_charge, 'COP')}
          </p>
          {preview.balance_amount !== null ? (
            <>
              <p>
                {t('studioRental:browse.balanceLater')}: {formatPrice(preview.balance_amount, 'COP')}
              </p>
              <p className='text-xs text-muted-foreground'>{t('studioRental:browse.balanceDueHint')}</p>
            </>
          ) : null}
        </>
      ) : (
        <p className='pt-2 text-base font-semibold'>
          {t('studioRental:browse.dueNow')}: {formatPrice(preview.amount_to_charge, 'COP')}
        </p>
      )}
    </div>
  );
}
