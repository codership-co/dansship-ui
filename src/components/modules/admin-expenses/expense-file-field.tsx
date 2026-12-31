import { useTranslation } from 'react-i18next';

import { OptionalFileUpload } from '@components/forms/optional-file-upload';
import { Label } from '@components/ui';
import { PaymentProofContentTypesList } from '@core/api';

const FILE_TYPES = [...PaymentProofContentTypesList, 'application/pdf'];

interface ExpenseFileFieldProps {
  label: string;
  value: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
}

/** An image or a PDF: a support, a receipt or a payee's document. */
export function ExpenseFileField({ label, value, onChange, disabled }: ExpenseFileFieldProps) {
  const { t } = useTranslation();

  return (
    <div className='grid content-start gap-1.5' role='group' aria-label={label}>
      <Label>{label}</Label>
      <OptionalFileUpload
        value={value}
        onChange={onChange}
        acceptedTypes={FILE_TYPES}
        label={t('payments:admin.expenses.upload')}
        invalidTypeMessage={t('payments:admin.income.form.proofInvalid')}
        disabled={disabled}
        showPreview={false}
      />
    </div>
  );
}
