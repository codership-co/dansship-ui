import { zodResolver } from '@hookform/resolvers/zod';
import { TFunction } from 'i18next';
import { Button } from 'polpo/components';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { LuArrowLeft } from 'react-icons/lu';
import { Link } from 'react-router';
import { z } from 'zod';

import { PasswordFieldset } from '@components/form-fields';
import { useAuth } from '@contexts';
import { DANSSHIP_ERROR_CODE } from '@core/api';
import { PageURLS } from '@core/constants';

const createCreatePasswordFormSchema = (t: TFunction) =>
  z
    .object({
      password: z
        .string()
        .min(1, { message: t('validation:required') })
        .min(8, { message: t('validation:password.length') }),
      confirm_password: z.string().min(1, { message: t('validation:required') }),
    })
    .refine(data => data.password === data.confirm_password, {
      message: t('validation:password.match'),
      path: ['confirm_password'],
    });

type CreatePasswordFormData = z.infer<ReturnType<typeof createCreatePasswordFormSchema>>;

const LINK_ERROR_KEYS: Record<string, string> = {
  [DANSSHIP_ERROR_CODE.ACCOUNT_CLAIM_LINK_USED]: 'auth:createPassword.linkUsed',
  [DANSSHIP_ERROR_CODE.ACCOUNT_CLAIM_LINK_INVALID]: 'auth:createPassword.linkInvalid',
};

interface CreatePasswordFormProps {
  token: string;
}

/** Sets the first password of a light account from its emailed link (ADR-062). */
export function CreatePasswordForm({ token }: CreatePasswordFormProps) {
  const { t } = useTranslation();
  const { createPassword } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(token ? null : 'auth:createPassword.linkInvalid');

  const { control, handleSubmit } = useForm<CreatePasswordFormData>({
    resolver: zodResolver(createCreatePasswordFormSchema(t)),
    defaultValues: { password: '', confirm_password: '' },
  });

  const onSubmit = handleSubmit(async ({ password, confirm_password }) => {
    setIsSubmitting(true);
    const result = await createPassword({ token, password, confirm_password });
    setIsSubmitting(false);

    if (!result.ok) {
      setErrorKey(LINK_ERROR_KEYS[result.errorCode ?? ''] ?? 'auth:createPassword.failed');
    }
  });

  if (errorKey && errorKey !== 'auth:createPassword.failed') {
    return (
      <section className='grid gap-4 text-center'>
        <p role='alert'>{t(errorKey)}</p>
        <Link to={PageURLS.auth.login} viewTransition>
          <Button color='primary' fullWidth>
            {t('auth:createPassword.goToLogin')}
          </Button>
        </Link>
        <Link to={PageURLS.auth.forgotPassword} viewTransition>
          <Button variant='text' color='primary' fullWidth>
            {t('auth:createPassword.useCode')}
          </Button>
        </Link>
      </section>
    );
  }

  return (
    <form onSubmit={onSubmit} className='space-y-6'>
      <PasswordFieldset
        control={control}
        passwordName='password'
        confirmPasswordName='confirm_password'
        passwordLabel={t('auth:signup.password.label')}
        confirmPasswordLabel={t('auth:signup.confirmPassword')}
        showStrength
        strengthLabel={t('auth:signup.password.strength')}
        strengthLabels={{
          weak: t('auth:signup.password.weak'),
          good: t('auth:signup.password.good'),
          strong: t('auth:signup.password.strong'),
        }}
      />

      {errorKey && (
        <p role='alert' className='text-sm text-alert-600'>
          {t(errorKey)}
        </p>
      )}

      <section className='grid gap-2'>
        <Button type='submit' isLoading={isSubmitting} color='primary' fullWidth>
          {t('auth:createPassword.submit')}
        </Button>
        <Link to={PageURLS.auth.login} viewTransition>
          <Button variant='text' color='primary' fullWidth>
            <LuArrowLeft className='w-4 h-4' />
            {t('auth:resetPassword.backToLogin')}
          </Button>
        </Link>
      </section>
    </form>
  );
}
