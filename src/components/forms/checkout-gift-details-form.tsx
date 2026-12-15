import { zodResolver } from '@hookform/resolvers/zod';
import { TFunction } from 'i18next';
import { Button } from 'polpo/components';
import { useCallback, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { LuArrowLeft, LuArrowRight } from 'react-icons/lu';
import { z } from 'zod';

import { DateField, EmailField, TextareaField, TextField } from '@components/form-fields';
import { CheckoutFormValues } from '@components/forms/checkout-review-plan-form';
import { GiftSendDateTip, formatSendHour } from '@components/modules/gifts';
import { useAuth } from '@contexts';
import { colombiaToday, formatCalendarDay, parseCalendarDay, toCalendarDay } from '@helpers';
import { useGiftDeliverySettings } from '@hooks';

const createGiftDetailsSchema = (t: TFunction, maxSendDate: Date | undefined) =>
  z
    .object({
      gift_sender_display_name: z.string(),
      gift_recipient_name: z.string(),
      gift_recipient_email: z.string(),
      gift_message: z.string(),
      gift_send_date: z.date({ error: t('validation:required') }),
    })
    .superRefine((data, ctx) => {
      if (!data.gift_recipient_name.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: t('validation:required'),
          path: ['gift_recipient_name'],
        });
      }

      if (!data.gift_recipient_email.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: t('validation:required'),
          path: ['gift_recipient_email'],
        });
      } else if (!z.string().email().safeParse(data.gift_recipient_email.trim()).success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: t('validation:email'),
          path: ['gift_recipient_email'],
        });
      }

      if (data.gift_send_date < colombiaToday() || (maxSendDate && data.gift_send_date > maxSendDate)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: t('gifts:sendDate.pickInRange'),
          path: ['gift_send_date'],
        });
      }
    });

type GiftDetailsFormValues = z.infer<ReturnType<typeof createGiftDetailsSchema>>;

interface CheckoutGiftDetailsFormProps {
  defaultFormValues: CheckoutFormValues;
  onBack: () => void;
  onSubmit: (data: CheckoutFormValues) => Promise<void>;
}

/**
 * «Datos del regalo» (ADR-074): De (optional; empty = anonymous) → Para → Mensaje →
 * the day the gift email goes out (today by default).
 */
export function CheckoutGiftDetailsForm({ defaultFormValues, onBack, onSubmit }: CheckoutGiftDetailsFormProps) {
  const { t, i18n } = useTranslation();
  const { user, isAuthenticated } = useAuth();
  const { settings, sendHour } = useGiftDeliverySettings();
  const today = colombiaToday();
  const maxSendDate = parseCalendarDay(settings?.max_send_date);

  const { handleSubmit, watch, control, setValue } = useForm<GiftDetailsFormValues>({
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    resolver: zodResolver(createGiftDetailsSchema(t, maxSendDate)),
    defaultValues: {
      gift_sender_display_name: defaultFormValues.gift_sender_display_name,
      gift_recipient_name: defaultFormValues.gift_recipient_name,
      gift_recipient_email: defaultFormValues.gift_recipient_email,
      gift_message: defaultFormValues.gift_message,
      gift_send_date: parseCalendarDay(defaultFormValues.gift_send_date) ?? today,
    },
  });

  const senderName = watch('gift_sender_display_name');

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    const profileName = user.fullName || user.displayName || user.name || '';

    if (profileName && !defaultFormValues.gift_sender_display_name) {
      setValue('gift_sender_display_name', profileName);
    }
  }, [defaultFormValues.gift_sender_display_name, isAuthenticated, setValue, user]);

  const handleInternalSubmit = useCallback(
    async (formData: GiftDetailsFormValues) => {
      const sendDay = toCalendarDay(formData.gift_send_date);

      await onSubmit({
        ...defaultFormValues,
        is_gift: true,
        start_date: undefined,
        gift_recipient_name: formData.gift_recipient_name.trim(),
        gift_recipient_email: formData.gift_recipient_email.trim(),
        gift_message: formData.gift_message,
        gift_sender_display_name: formData.gift_sender_display_name.trim(),
        // Today means «as soon as the payment is approved»: nothing to schedule.
        gift_send_date: sendDay === toCalendarDay(colombiaToday()) ? '' : sendDay,
      });
    },
    [defaultFormValues, onSubmit],
  );

  return (
    <form onSubmit={handleSubmit(handleInternalSubmit)} className='grid grid-rows-[1fr_auto] h-full'>
      <div className='grid gap-6 content-start'>
        <TextField
          control={control}
          name='gift_sender_display_name'
          label={t('gifts:senderOptional')}
          placeholder={t('gifts:senderPlaceholder')}
          helperText={senderName.trim() ? t('gifts:senderHint') : t('gifts:senderHintEmpty')}
        />
        <TextField
          control={control}
          name='gift_recipient_name'
          label={t('gifts:recipientName')}
          placeholder={t('gifts:recipientNamePlaceholder')}
        />
        <EmailField
          control={control}
          name='gift_recipient_email'
          label={t('gifts:recipientEmail')}
          placeholder={t('common:placeholder.email')}
        />
        <TextareaField
          control={control}
          name='gift_message'
          label={t('gifts:message')}
          placeholder={t('gifts:messagePlaceholder')}
          rows={3}
        />
        <DateField
          control={control}
          name='gift_send_date'
          label={t('gifts:sendDate.label')}
          labelAddon={<GiftSendDateTip />}
          min={today}
          max={maxSendDate}
          helperText={
            settings
              ? t('gifts:sendDate.help', {
                  hour: formatSendHour(sendHour, i18n.language),
                  date: formatCalendarDay(settings.max_send_date, i18n.language),
                })
              : undefined
          }
        />
      </div>

      <div className='flex flex-wrap justify-end gap-2 pt-4'>
        <Button type='button' className='flex items-center' variant='outlined' color='primary' onClick={onBack}>
          <LuArrowLeft />
          {t('common:back')}
        </Button>
        <Button color='primary' variant='solid' className='flex items-center'>
          {t('common:next')}
          <LuArrowRight />
        </Button>
      </div>
    </form>
  );
}
