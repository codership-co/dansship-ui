import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { invoicingErrorMessage } from './invoicing-errors';
import { useInvoicingDates } from './invoicing-format';

import { SpinnerLoader } from '@components/loaders';
import {
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@components/ui';
import { DansshipAPI, type BillablePayment } from '@core/api';
import { formatPrice, toColombiaDateKey } from '@helpers';
import { usePromise } from '@hooks';

const MAX_PAYMENTS = 100;

interface LineDraft {
  selected: boolean;
  amount: string;
  note: string;
}

interface RegisterInvoiceDialogProps {
  payment: BillablePayment;
  onClose: () => void;
  onSaved: () => void;
}

function Field({
  id,
  label,
  value,
  onChange,
  type = 'text',
  max,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  max?: string;
}) {
  return (
    <div className='grid gap-1.5'>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} max={max} value={value} onChange={event => onChange(event.target.value)} />
    </div>
  );
}

/** Mounted only while open. Offers every pending payment of the same person. */
export function RegisterInvoiceDialog({ payment, onClose, onSaved }: RegisterInvoiceDialogProps) {
  const { t } = useTranslation();
  const dates = useInvoicingDates();
  const today = toColombiaDateKey(new Date());
  const [number, setNumber] = useState('');
  const [issuedOn, setIssuedOn] = useState(today);
  const [cufe, setCufe] = useState('');
  const [note, setNote] = useState('');
  // The API decides the default buyer (a configured one for minors).
  const [buyer, setBuyer] = useState({
    name: payment.default_buyer.name,
    documentType: payment.default_buyer.document_type ?? 'CC',
    documentNumber: payment.default_buyer.document_number ?? '',
    email: payment.default_buyer.email ?? '',
    address: payment.default_buyer.address ?? '',
  });
  const [drafts, setDrafts] = useState<Record<string, LineDraft>>({});
  const [isSaving, setIsSaving] = useState(false);

  const { response, isLoading } = usePromise(
    () =>
      DansshipAPI.electronicInvoicesAdmin.listPayments(
        { user_id: payment.user_id ?? undefined, status: 'pending' },
        1,
        MAX_PAYMENTS,
      ),
    Boolean(payment.user_id),
    [payment.user_id],
  );
  // Someone without an account has no other payments to group.
  const payments = !payment.user_id ? [payment] : response?.ok ? (response.data?.items ?? []) : [];
  const loadFailed = Boolean(response && !response.ok);

  const draftOf = (item: BillablePayment): LineDraft =>
    drafts[item.payment_intent_id] ?? {
      selected: item.payment_intent_id === payment.payment_intent_id,
      amount: String(item.amount),
      note: '',
    };
  const update = (item: BillablePayment, change: Partial<LineDraft>) =>
    setDrafts(current => ({ ...current, [item.payment_intent_id]: { ...draftOf(item), ...change } }));

  const selected = payments.filter(item => draftOf(item).selected);
  const isChanged = (item: BillablePayment) => Number(draftOf(item).amount) !== item.amount;
  const linesValid = selected.every(
    item => Number(draftOf(item).amount) > 0 && (!isChanged(item) || draftOf(item).note.trim()),
  );
  const total = selected.reduce((sum, item) => sum + (Number(draftOf(item).amount) || 0), 0);
  const canSave =
    selected.length > 0 &&
    linesValid &&
    Boolean(number.trim() && issuedOn && issuedOn <= today) &&
    Boolean(buyer.name.trim() && buyer.documentType.trim() && buyer.documentNumber.trim()) &&
    !isSaving;

  const save = async () => {
    setIsSaving(true);

    try {
      const result = await DansshipAPI.electronicInvoicesAdmin.createInvoice({
        number: number.trim(),
        issued_on: issuedOn,
        cufe: cufe.trim() || null,
        note: note.trim() || null,
        buyer: {
          name: buyer.name.trim(),
          document_type: buyer.documentType.trim(),
          document_number: buyer.documentNumber.trim(),
          email: buyer.email.trim() || null,
          address: buyer.address.trim() || null,
        },
        lines: selected.map(item => ({
          payment_intent_id: item.payment_intent_id,
          amount: draftOf(item).amount,
          adjustment_note: isChanged(item) ? draftOf(item).note.trim() : null,
        })),
      });

      if (!result.ok) {
        toast.error(invoicingErrorMessage(t, result.error));

        return;
      }

      toast.success(t('admin:invoicing.register.success'));
      onSaved();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent className='max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{t('admin:invoicing.register.title')}</DialogTitle>
          <DialogDescription>
            {t('admin:invoicing.register.description', { name: payment.full_name })}
          </DialogDescription>
        </DialogHeader>

        <form
          className='grid gap-4'
          onSubmit={event => {
            event.preventDefault();

            if (canSave) void save();
          }}
        >
          <div className='grid gap-2'>
            <span className='font-semibold'>{t('admin:invoicing.register.payments')}</span>
            {loadFailed ? (
              <p role='alert' className='m-0 text-sm'>
                {t('admin:invoicing.loadFailed')}
              </p>
            ) : null}
            {isLoading && !payments.length ? <SpinnerLoader /> : null}
            {payments.map(item => {
              const draft = draftOf(item);
              const id = `invoice-line-${item.payment_intent_id}`;
              const concept = item.concept ?? t(`admin:invoicing.purchaseTypes.${item.purchase_type}`);

              return (
                <div key={item.payment_intent_id} className='grid gap-2 rounded-md border border-border p-3'>
                  <div className='flex items-start gap-3'>
                    <Checkbox
                      id={id}
                      checked={draft.selected}
                      onCheckedChange={checked => update(item, { selected: checked === true })}
                    />
                    <label htmlFor={id} className='m-0 grid flex-1 text-sm'>
                      <span className='font-medium'>{concept}</span>
                      <span className='text-muted-foreground'>
                        {dates.instant(item.paid_at)} · {formatPrice(item.amount, 'COP')}
                      </span>
                      {item.refunded_outside ? (
                        <span className='text-muted-foreground'>{t('admin:invoicing.refundedOutside')}</span>
                      ) : null}
                    </label>
                  </div>
                  {draft.selected ? (
                    <Field
                      id={`${id}-amount`}
                      type='number'
                      label={t('admin:invoicing.register.amount')}
                      value={draft.amount}
                      onChange={amount => update(item, { amount })}
                    />
                  ) : null}
                  {draft.selected && isChanged(item) ? (
                    <Field
                      id={`${id}-note`}
                      label={t('admin:invoicing.register.adjustmentNote')}
                      value={draft.note}
                      onChange={value => update(item, { note: value })}
                    />
                  ) : null}
                </div>
              );
            })}
            <p className='m-0 text-right font-semibold'>
              {t('admin:invoicing.register.total', { total: formatPrice(total, 'COP') })}
            </p>
          </div>

          <div className='grid gap-3 sm:grid-cols-2'>
            <Field
              id='invoice-number'
              label={t('admin:invoicing.register.number')}
              value={number}
              onChange={setNumber}
            />
            <Field
              id='invoice-date'
              type='date'
              max={today}
              label={t('admin:invoicing.register.issuedOn')}
              value={issuedOn}
              onChange={setIssuedOn}
            />
          </div>
          <Field id='invoice-cufe' label={t('admin:invoicing.register.cufe')} value={cufe} onChange={setCufe} />

          <div className='grid gap-3'>
            <span className='font-semibold'>{t('admin:invoicing.register.buyer')}</span>
            {payment.is_minor ? (
              <p role='status' className='m-0 rounded-md border border-warning bg-warning/10 p-3 text-sm'>
                {t('admin:invoicing.register.minorNotice')}
              </p>
            ) : null}
            <Field
              id='invoice-buyer-name'
              label={t('admin:invoicing.register.buyerName')}
              value={buyer.name}
              onChange={name => setBuyer(current => ({ ...current, name }))}
            />
            <div className='grid gap-3 sm:grid-cols-2'>
              <Field
                id='invoice-buyer-type'
                label={t('admin:invoicing.register.buyerDocumentType')}
                value={buyer.documentType}
                onChange={documentType => setBuyer(current => ({ ...current, documentType }))}
              />
              <Field
                id='invoice-buyer-document'
                label={t('admin:invoicing.register.buyerDocumentNumber')}
                value={buyer.documentNumber}
                onChange={documentNumber => setBuyer(current => ({ ...current, documentNumber }))}
              />
            </div>
            <Field
              id='invoice-buyer-email'
              label={t('admin:invoicing.register.buyerEmail')}
              value={buyer.email}
              onChange={email => setBuyer(current => ({ ...current, email }))}
            />
            <Field
              id='invoice-buyer-address'
              label={t('admin:invoicing.register.buyerAddress')}
              value={buyer.address}
              onChange={address => setBuyer(current => ({ ...current, address }))}
            />
          </div>

          <Field id='invoice-note' label={t('admin:invoicing.register.note')} value={note} onChange={setNote} />

          <DialogFooter>
            <Button color='primary' variant='outlined' type='button' onClick={onClose}>
              {t('admin:invoicing.cancel')}
            </Button>
            <Button color='primary' variant='solid' type='submit' disabled={!canSave}>
              {t('admin:invoicing.register.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
