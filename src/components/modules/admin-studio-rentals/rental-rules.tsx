import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { rentalAdminErrorText } from './rental-admin-errors';
import { Field, RentalDialog } from './rental-form';
import { TABLE_BOX } from './responsive-table';

import { Input } from '@components/ui';
import { DansshipAPI, type RentalSettings } from '@core/api';
import { useCallablePromise } from '@hooks';

/** The limits the API accepts. */
const RULES: Array<{ key: keyof RentalSettings; min: number; max: number }> = [
  { key: 'balance_due_days_before', min: 0, max: 60 },
  { key: 'first_payment_hours', min: 1, max: 720 },
  { key: 'min_lead_hours', min: 0, max: 720 },
  { key: 'min_charged_hours', min: 1, max: 24 },
  { key: 'bulk_min_dates', min: 2, max: 100 },
];

export function RentalRules({ settings, onSaved }: { settings: RentalSettings; onSaved: () => void }) {
  const { t } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);
  const lines = [
    ...RULES.map(({ key }) => ({
      label: t(`studioRental:admin.rules.${key}.label`),
      value: t(`studioRental:admin.rules.${key}.value`, { count: settings[key] }),
    })),
    { label: t('studioRental:admin.rules.unpaid.label'), value: t('studioRental:admin.rules.unpaid.value') },
  ];

  return (
    <section className='grid grid-cols-[minmax(0,1fr)] gap-3'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h3 className='m-0 font-main text-lg font-semibold'>{t('studioRental:admin.rules.title')}</h3>
        <Button
          type='button'
          color='primary'
          variant='outlined'
          size='small'
          className='min-h-11'
          onClick={() => setIsEditing(true)}
        >
          {t('studioRental:admin.rules.edit')}
        </Button>
      </div>
      <dl className={`m-0 text-sm ${TABLE_BOX}`}>
        {lines.map(line => (
          <div
            key={line.label}
            className='grid gap-1 border-b border-border px-4 py-3 last:border-b-0 sm:grid-cols-2 sm:gap-4'
          >
            <dt>{line.label}</dt>
            <dd className='m-0 font-semibold'>{line.value}</dd>
          </div>
        ))}
      </dl>
      {isEditing ? (
        <RulesDialog
          settings={settings}
          onClose={() => setIsEditing(false)}
          onSaved={() => {
            toast.success(t('studioRental:admin.toast.rulesSaved'));
            setIsEditing(false);
            onSaved();
          }}
        />
      ) : null}
    </section>
  );
}

function RulesDialog({
  settings,
  onClose,
  onSaved,
}: {
  settings: RentalSettings;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const [values, setValues] = useState(
    () =>
      Object.fromEntries(RULES.map(({ key }) => [key, String(settings[key])])) as Record<keyof RentalSettings, string>,
  );
  const [error, setError] = useState<string | null>(null);
  const { call: save, isLoading } = useCallablePromise((payload: RentalSettings) =>
    DansshipAPI.studioRentalAdmin.saveSettings(payload),
  );

  const submit = async () => {
    const wrong = RULES.find(
      ({ key, min, max }) => !values[key] || Number(values[key]) < min || Number(values[key]) > max,
    );

    if (wrong) {
      setError(
        t('studioRental:admin.errors.ruleRange', {
          label: t(`studioRental:admin.rules.${wrong.key}.field`),
          min: wrong.min,
          max: wrong.max,
        }),
      );

      return;
    }

    const result = await save(
      Object.fromEntries(RULES.map(({ key }) => [key, Number(values[key])])) as unknown as RentalSettings,
    );

    if (result.ok) onSaved();
    else setError(rentalAdminErrorText(result.error, t));
  };

  return (
    <RentalDialog
      title={t('studioRental:admin.rules.title')}
      description={t('studioRental:admin.rules.hint')}
      error={error}
      isSaving={isLoading}
      onSave={() => void submit()}
      onClose={onClose}
    >
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
        {RULES.map(({ key }) => (
          <Field key={key} label={t(`studioRental:admin.rules.${key}.field`)}>
            {id => (
              <Input
                id={id}
                inputMode='numeric'
                value={values[key]}
                onChange={event => {
                  const next = event.target.value.replace(/\D/g, '');

                  setValues(current => ({ ...current, [key]: next }));
                  setError(null);
                }}
              />
            )}
          </Field>
        ))}
      </div>
    </RentalDialog>
  );
}
