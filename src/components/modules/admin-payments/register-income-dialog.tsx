import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuPencil } from 'react-icons/lu';
import { toast } from 'sonner';

import { CreatePersonAction } from '../admin-assisted/create-person-action';
import { PersonPicker } from '../admin-assisted/person-picker';
import { useInvoicingDates } from '../admin-invoicing';

import { incomeErrorMessage } from './income-errors';
import { MoneyTypesDialog } from './money-types-dialog';

import { OptionalFileUpload } from '@components/forms/optional-file-upload';
import { SpinnerLoader } from '@components/loaders';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@components/ui';
import {
  DansshipAPI,
  PaymentProofContentTypesList,
  type IncomeChannel,
  type OtherIncomePayload,
  type PersonSearchResult,
} from '@core/api';
import { formatPrice, toColombiaDateKey } from '@helpers';
import { usePromise } from '@hooks';

const FORM_ID = 'register-income-form';
/** The charge is not among the ones Bold notified. */
const OTHER_CHARGE = 'other';
const PROOF_TYPES = [...PaymentProofContentTypesList, 'application/pdf'];
const CHANNELS: Array<IncomeChannel> = ['transfer', 'bold'];

interface RegisterIncomeDialogProps {
  onClose: () => void;
  onSaved: () => void;
}

/** Registers money that came in outside the app. Mounted only while open. */
export function RegisterIncomeDialog({ onClose, onSaved }: RegisterIncomeDialogProps) {
  const { t } = useTranslation();
  const dates = useInvoicingDates();
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [person, setPerson] = useState<PersonSearchResult | null>(null);
  const [payerName, setPayerName] = useState('');
  const [channel, setChannel] = useState<IncomeChannel>('transfer');
  const [chargeReference, setChargeReference] = useState('');
  const [boldReference, setBoldReference] = useState('');
  const [proof, setProof] = useState<File | null>(null);
  const [typedDate, setTypedDate] = useState(toColombiaDateKey(new Date()));
  const [typedAmount, setTypedAmount] = useState('');
  const [typeId, setTypeId] = useState('');
  const [description, setDescription] = useState('');
  const [isManagingTypes, setIsManagingTypes] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const {
    response: optionsResponse,
    isLoading: isLoadingOptions,
    reFetch: reloadOptions,
  } = usePromise(() => DansshipAPI.financeAdmin.getOtherIncomeOptions(), true, []);
  const {
    response: typesResponse,
    isLoading: isLoadingTypes,
    reFetch: reloadTypes,
  } = usePromise(() => DansshipAPI.financeAdmin.listIncomeTypes(), true, []);
  const options = optionsResponse?.ok ? optionsResponse.data : undefined;
  const types = typesResponse?.ok ? (typesResponse.data ?? []) : [];
  const failed = Boolean((optionsResponse && !optionsResponse.ok) || (typesResponse && !typesResponse.ok));
  const isLoading = (isLoadingOptions && !options) || (isLoadingTypes && !typesResponse);
  const notStarted = options ? options.starts_on > options.today : false;

  const activeTypes = types.filter(type => type.is_active);
  const selectedTypeId = activeTypes.some(type => type.id === typeId) ? typeId : '';
  const isBold = channel === 'bold';
  // Bold's own date and value; the API reads them again from its notification.
  const charge = isBold ? options?.bold_charges.find(item => item.reference === chargeReference) : undefined;
  const receivedOn = charge?.received_on ?? typedDate;
  const amount = charge ? String(charge.amount) : typedAmount;
  const isDayAllowed = Boolean(options && receivedOn >= options.starts_on && receivedOn <= options.today);
  const canSave =
    Boolean(person || payerName.trim()) &&
    (!isBold || Boolean(chargeReference)) &&
    isDayAllowed &&
    Number(amount) > 0 &&
    Boolean(selectedTypeId && description.trim()) &&
    !isSaving;

  const changeChannel = (value: string) => {
    setChannel(value as IncomeChannel);
    setChargeReference('');
    setBoldReference('');
    setProof(null);
  };

  const uploadProof = async () => {
    if (isBold || !proof) return undefined;

    try {
      return await DansshipAPI.financeAdmin.uploadProof(proof);
    } catch {
      toast.error(t('payments:admin.income.form.proofFailed'));

      return null;
    }
  };

  const save = async () => {
    setIsSaving(true);

    try {
      const proofKey = await uploadProof();

      if (proofKey === null) return;

      const payload: OtherIncomePayload = {
        idempotency_key: idempotencyKey,
        user_id: person?.id ?? null,
        payer_name: person ? null : payerName.trim(),
        income_type_id: selectedTypeId,
        description: description.trim(),
        channel,
        proof_key: proofKey,
        ...(charge
          ? { bold_charge_reference: charge.reference }
          : {
              received_on: typedDate,
              amount: typedAmount,
              bold_reference: isBold ? boldReference.trim() || undefined : undefined,
            }),
      };
      const result = await DansshipAPI.financeAdmin.registerOtherIncome(payload);

      if (!result.ok) {
        toast.error(incomeErrorMessage(t, result.error));
        void reloadOptions();

        return;
      }

      toast.success(t('payments:admin.income.form.success'));
      onSaved();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent aria-describedby={undefined} className='max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{t('payments:admin.income.register')}</DialogTitle>
        </DialogHeader>

        {failed ? (
          <div role='alert' className='grid justify-items-center gap-3 py-6 text-center'>
            <p className='m-0 text-sm text-muted-foreground'>{t('admin:invoicing.loadFailed')}</p>
            <Button
              color='primary'
              variant='outlined'
              type='button'
              onClick={() => {
                void reloadOptions();
                void reloadTypes();
              }}
            >
              {t('admin:invoicing.retry')}
            </Button>
          </div>
        ) : isLoading ? (
          <SpinnerLoader />
        ) : options && notStarted ? (
          <p role='status' className='m-0 rounded-md border border-warning bg-warning/10 p-3 text-sm'>
            {t('payments:admin.income.form.notStarted', { date: dates.day(options.starts_on) })}
          </p>
        ) : options ? (
          <>
            {/* Outside the form: these open or submit their own forms. */}
            <div className='grid gap-2'>
              <PersonPicker person={person} onSelect={setPerson} label={t('payments:admin.income.form.person')} />
              {person ? null : <CreatePersonAction subject='income' onCreated={setPerson} />}
            </div>

            <form
              id={FORM_ID}
              className='grid gap-4'
              onSubmit={event => {
                event.preventDefault();

                if (canSave) void save();
              }}
            >
              {person ? null : (
                <div className='grid gap-1.5'>
                  <Label htmlFor='income-payer'>{t('payments:admin.income.form.payerName')}</Label>
                  <Input
                    id='income-payer'
                    maxLength={255}
                    placeholder={t('payments:admin.income.form.payerPlaceholder')}
                    value={payerName}
                    onChange={event => setPayerName(event.target.value)}
                  />
                </div>
              )}

              <div className='grid gap-1.5'>
                <Label htmlFor='income-channel'>{t('payments:admin.income.form.channel')}</Label>
                <Select value={channel} onValueChange={changeChannel}>
                  <SelectTrigger id='income-channel'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CHANNELS.map(value => (
                      <SelectItem key={value} value={value}>
                        {t(`payments:admin.income.channel.${value}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {isBold ? (
                <div className='grid gap-1.5'>
                  <Label htmlFor='income-charge'>{t('payments:admin.income.form.charge')}</Label>
                  <Select value={chargeReference} onValueChange={setChargeReference}>
                    <SelectTrigger id='income-charge'>
                      <SelectValue placeholder={t('payments:admin.income.form.chargePlaceholder')} />
                    </SelectTrigger>
                    <SelectContent>
                      {options.bold_charges.map(item => (
                        <SelectItem key={item.reference} value={item.reference}>
                          {t('payments:admin.income.form.chargeOption', {
                            date: dates.day(item.received_on),
                            amount: formatPrice(item.amount, 'COP'),
                            reference: item.reference,
                          })}
                        </SelectItem>
                      ))}
                      <SelectItem value={OTHER_CHARGE}>{t('payments:admin.income.form.chargeOther')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className='grid gap-1.5'>
                  <Label>{t('payments:admin.income.form.proof')}</Label>
                  <OptionalFileUpload
                    value={proof}
                    onChange={setProof}
                    acceptedTypes={PROOF_TYPES}
                    label={t('payments:admin.income.form.proofUpload')}
                    invalidTypeMessage={t('payments:admin.income.form.proofInvalid')}
                    disabled={isSaving}
                    showPreview={false}
                  />
                </div>
              )}

              {chargeReference === OTHER_CHARGE ? (
                <div className='grid gap-1.5'>
                  <Label htmlFor='income-reference'>{t('payments:admin.income.form.boldReference')}</Label>
                  <Input
                    id='income-reference'
                    maxLength={100}
                    value={boldReference}
                    onChange={event => setBoldReference(event.target.value)}
                  />
                </div>
              ) : null}

              <div className='grid gap-3 sm:grid-cols-2'>
                <div className='grid gap-1.5'>
                  <Label htmlFor='income-date'>{t('payments:admin.income.form.receivedOn')}</Label>
                  <Input
                    id='income-date'
                    type='date'
                    min={options.starts_on}
                    max={options.today}
                    disabled={Boolean(charge)}
                    value={receivedOn}
                    onChange={event => setTypedDate(event.target.value)}
                  />
                </div>
                <div className='grid gap-1.5'>
                  <Label htmlFor='income-amount'>{t('payments:admin.income.form.amount')}</Label>
                  <Input
                    id='income-amount'
                    type='number'
                    inputMode='numeric'
                    min={1}
                    disabled={Boolean(charge)}
                    value={amount}
                    onChange={event => setTypedAmount(event.target.value)}
                  />
                </div>
              </div>

              <div className='grid gap-1.5'>
                <Label htmlFor='income-type'>{t('payments:admin.income.form.type')}</Label>
                <div className='flex items-center gap-2'>
                  <div className='min-w-0 flex-1'>
                    <Select value={selectedTypeId} onValueChange={setTypeId}>
                      <SelectTrigger id='income-type'>
                        <SelectValue placeholder={t('payments:admin.income.form.typePlaceholder')} />
                      </SelectTrigger>
                      <SelectContent>
                        {activeTypes.map(type => (
                          <SelectItem key={type.id} value={type.id}>
                            {type.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    color='primary'
                    variant='outlined'
                    size='small'
                    type='button'
                    forIcon
                    className='size-11 shrink-0'
                    aria-label={t('payments:admin.income.types.manage')}
                    title={t('payments:admin.income.types.manage')}
                    onClick={() => setIsManagingTypes(true)}
                  >
                    <LuPencil aria-hidden />
                  </Button>
                </div>
              </div>

              <div className='grid gap-1.5'>
                <Label htmlFor='income-description'>{t('payments:admin.income.form.description')}</Label>
                <Input
                  id='income-description'
                  maxLength={255}
                  placeholder={t('payments:admin.income.form.descriptionPlaceholder')}
                  value={description}
                  onChange={event => setDescription(event.target.value)}
                />
              </div>
            </form>

            <DialogFooter>
              <Button color='primary' variant='outlined' type='button' onClick={onClose}>
                {t('payments:admin.income.form.cancel')}
              </Button>
              <Button color='primary' variant='solid' type='submit' form={FORM_ID} disabled={!canSave}>
                {t('payments:admin.income.form.save')}
              </Button>
            </DialogFooter>
          </>
        ) : null}

        {isManagingTypes ? (
          <MoneyTypesDialog
            title={t('payments:admin.income.types.title')}
            description={t('payments:admin.income.types.description')}
            types={types}
            onCreate={name => DansshipAPI.financeAdmin.createIncomeType({ name, is_invoiceable: false })}
            onUpdate={(id, change) => DansshipAPI.financeAdmin.updateIncomeType(id, change)}
            errorMessage={error => incomeErrorMessage(t, error)}
            onClose={() => setIsManagingTypes(false)}
            onChanged={reloadTypes}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
