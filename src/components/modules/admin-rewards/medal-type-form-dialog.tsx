import { Button } from 'polpo/components';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { levelText, MedalImage, rewardErrorText } from '../rewards';

import { Field } from './form-field';

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@components/ui';
import { DansshipAPI, type AdminMedalType, type MedalLevel, type MedalShape } from '@core/api';
import { cn } from '@helpers';

interface MedalTypeFormDialogProps {
  /** Null keeps it closed. */
  target: AdminMedalType | 'new' | null;
  onClose: () => void;
  onSaved: () => void;
}

/** Create or edit a medal type, with the picture of each level. */
export function MedalTypeFormDialog({ target, onClose, onSaved }: MedalTypeFormDialogProps) {
  const { t } = useTranslation();

  return (
    <Dialog open={target !== null} onOpenChange={open => (open ? undefined : onClose())}>
      <DialogContent aria-describedby={undefined} className='max-h-[95dvh] overflow-y-auto sm:max-w-xl'>
        <DialogHeader>
          <DialogTitle>
            {t(`rewards:admin.medalTypes.form.${target === 'new' ? 'createTitle' : 'editTitle'}`)}
          </DialogTitle>
        </DialogHeader>
        {target ? <MedalTypeForm type={target === 'new' ? null : target} onClose={onClose} onSaved={onSaved} /> : null}
      </DialogContent>
    </Dialog>
  );
}

const SHAPES: Array<MedalShape> = ['circle', 'star', 'hexagon'];
const PODIUM_LEVELS: Array<MedalLevel> = ['bronze', 'silver', 'gold'];
const IMAGE_TYPES = ['image/png', 'image/webp', 'image/jpeg'];
/** Same limit as the API (`MedalTypeWrite`). */
const MAX_NAME = 80;

/** A picture chosen now, or `null` to go back to the standard medal. */
type ImageChange = { file: File; url: string } | null;

function MedalTypeForm({
  type,
  onClose,
  onSaved,
}: Omit<MedalTypeFormDialogProps, 'target'> & { type: AdminMedalType | null }) {
  const { t, i18n } = useTranslation();
  const [name, setName] = useState(type?.name ?? '');
  const [shape, setShape] = useState<MedalShape>(type?.shape ?? 'star');
  const [hasPodium, setHasPodium] = useState(type?.has_podium ?? true);
  const [changes, setChanges] = useState<Partial<Record<MedalLevel, ImageChange>>>({});
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const previewUrls = useRef<Array<string>>([]);
  const levels = hasPodium ? PODIUM_LEVELS : (['gold'] as const);
  const isLocked = Boolean(type?.achievements);

  useEffect(() => {
    const urls = previewUrls.current;

    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, []);

  const look = (level: MedalLevel) => {
    const change = changes[level];

    if (change !== undefined) return { level, shape, image_url: change?.url ?? null };

    return { ...type?.levels.find(item => item.level === level), level, shape };
  };

  const chooseFile = (level: MedalLevel, file: File | undefined) => {
    if (!file) return;

    if (!IMAGE_TYPES.includes(file.type)) {
      setError(t('rewards:admin.medalTypes.form.errors.file'));

      return;
    }

    const url = URL.createObjectURL(file);
    previewUrls.current.push(url);
    setError(null);
    setChanges(current => ({ ...current, [level]: { file, url } }));
  };

  const saveImage = async (typeId: string, level: MedalLevel) => {
    const change = changes[level];
    const hadImage = Boolean(type?.levels.find(item => item.level === level)?.image_url);

    if (change) await DansshipAPI.rewardsAdmin.uploadMedalImage(typeId, level, change.file);

    if (change === null && hadImage) {
      const { ok, error: apiError } = await DansshipAPI.rewardsAdmin.deleteMedalImage(typeId, level);

      if (!ok) throw apiError;
    }
  };

  const submit = async () => {
    if (!name.trim()) {
      setError(t('rewards:admin.medalTypes.form.errors.name'));

      return;
    }

    setIsSaving(true);
    const saved = await DansshipAPI.rewardsAdmin.saveMedalType(
      { name: name.trim(), shape, has_podium: hasPodium },
      type?.id,
    );

    if (!saved.ok || !saved.data) {
      setIsSaving(false);
      setError(rewardErrorText(i18n, saved.error, 'rewards:admin.actionFailed'));

      return;
    }

    const typeId = saved.data.id;
    const images = await Promise.allSettled(levels.map(level => saveImage(typeId, level)));
    const failed = levels.filter((_, index) => images[index].status === 'rejected');

    // The type itself is saved: the picture is tried again by editing it.
    if (failed.length) {
      toast.error(
        t('rewards:admin.medalTypes.imageFailed', {
          levels: failed.map(level => levelText(t, level).toLowerCase()).join(', '),
        }),
      );
    } else {
      toast.success(t(`rewards:admin.medalTypes.${type ? 'updated' : 'created'}`));
    }

    onSaved();
  };

  return (
    <form
      noValidate
      className='grid gap-4'
      onSubmit={event => {
        event.preventDefault();
        void submit();
      }}
    >
      <Field
        id='medal-type-name'
        label={t('rewards:admin.medalTypes.form.name')}
        placeholder={t('rewards:admin.medalTypes.form.namePlaceholder')}
        maxLength={MAX_NAME}
        value={name}
        onChange={value => {
          setError(null);
          setName(value);
        }}
      />
      <Choices
        name='medal-shape'
        legend={t('rewards:admin.medalTypes.form.shape')}
        value={shape}
        options={SHAPES.map(value => ({
          value,
          label: t(`rewards:admin.medalTypes.shapes.${value}`),
          icon: <MedalImage medal={{ shape: value, level: 'gold' }} className='size-7' />,
        }))}
        onChange={setShape}
      />
      <Choices
        name='medal-levels'
        legend={t('rewards:admin.medalTypes.form.levels')}
        value={hasPodium ? 'all' : 'gold'}
        disabled={isLocked}
        options={(['gold', 'all'] as const).map(value => ({
          value,
          label: t(`rewards:admin.medalTypes.podium.${value}`),
        }))}
        onChange={value => setHasPodium(value === 'all')}
      />
      {isLocked ? (
        <p className='m-0 text-sm text-muted-foreground'>{t('rewards:admin.medalTypes.form.locked')}</p>
      ) : null}

      <div className={cn('grid grid-cols-1 gap-3', hasPodium && 'sm:grid-cols-3')}>
        {levels.map(level => {
          const medal = look(level);
          const label = levelText(t, level);

          return (
            <div
              key={level}
              className='grid content-start justify-items-center gap-2 rounded-xl border border-border p-3.5 text-center'
            >
              <MedalImage medal={medal} className='size-22' />
              <span className='text-sm font-semibold'>{label}</span>
              <label className='relative inline-flex min-h-11 cursor-pointer items-center rounded-sm text-sm font-semibold text-primary underline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary'>
                {t(`rewards:admin.medalTypes.form.${medal.image_url ? 'change' : 'upload'}`)}
                <input
                  type='file'
                  accept={IMAGE_TYPES.join(',')}
                  aria-label={t('rewards:admin.medalTypes.form.imageFor', { level: label })}
                  className='absolute inset-0 cursor-pointer opacity-0'
                  onChange={event => {
                    chooseFile(level, event.target.files?.[0]);
                    event.target.value = '';
                  }}
                />
              </label>
              {medal.image_url ? (
                <Button
                  type='button'
                  color='primary'
                  variant='text'
                  size='small'
                  aria-label={t('rewards:admin.medalTypes.form.standardFor', { level: label })}
                  onClick={() => setChanges(current => ({ ...current, [level]: null }))}
                >
                  {t('rewards:admin.medalTypes.form.standard')}
                </Button>
              ) : null}
            </div>
          );
        })}
      </div>
      <p className='m-0 text-sm text-muted-foreground'>{t('rewards:admin.medalTypes.form.imageHint')}</p>

      {error ? (
        <p role='alert' className='m-0 text-sm font-medium text-alert-500'>
          {error}
        </p>
      ) : null}
      <div className='flex flex-wrap justify-end gap-2'>
        <Button type='button' color='primary' variant='outlined' disabled={isSaving} onClick={onClose}>
          {t('rewards:admin.back')}
        </Button>
        <Button type='submit' color='primary' variant='solid' disabled={isSaving}>
          {isSaving ? t('rewards:admin.processing') : t('rewards:admin.medalTypes.form.save')}
        </Button>
      </div>
    </form>
  );
}

interface ChoicesProps<Value extends string> {
  name: string;
  legend: string;
  value: Value;
  options: Array<{ value: Value; label: string; icon?: React.ReactNode }>;
  disabled?: boolean;
  onChange: (value: Value) => void;
}

/** One of a few options, all in sight. */
function Choices<Value extends string>({ name, legend, value, options, disabled, onChange }: ChoicesProps<Value>) {
  return (
    <fieldset className='m-0 min-w-0 border-0 p-0' disabled={disabled}>
      <legend className='mb-2 p-0 text-sm font-medium'>{legend}</legend>
      <div className='flex flex-wrap gap-2'>
        {options.map(option => (
          <label
            key={option.value}
            className='flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-white px-3.5 py-2 text-sm font-medium has-checked:border-primary has-checked:bg-primary-100 has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary has-disabled:cursor-default has-disabled:opacity-60'
          >
            <input
              type='radio'
              name={name}
              className='sr-only'
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.icon}
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
