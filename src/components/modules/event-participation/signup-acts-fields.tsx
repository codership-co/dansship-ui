import { Button } from 'polpo/components';
import { useFieldArray, useWatch, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { LuPlus } from 'react-icons/lu';

import { ActStatusBadge } from './act-status-badge';
import { newActDraft, visibleActFields, type SignupFormValues } from './signup-form-values';
import { EVENT_CARD } from './signup-styles';

import { DynamicFormSections } from '@components/modules/dynamic-form';
import { answerText, type ParticipantField } from '@core/api';
import { cn } from '@helpers';

interface SignupActsFieldsProps {
  control: Control<SignupFormValues>;
  /** The fields asked in each act («Se pide en cada número»). */
  actFields: Array<ParticipantField>;
}

/**
 * «Tus números»: one block per act with the questions asked in each act, «+ Agregar otro número» and
 * «Quitar este número» (a new act, or one still in review). An act she can no longer change is shown read-only.
 */
export function SignupActsFields({ control, actFields }: SignupActsFieldsProps) {
  const { t } = useTranslation();
  const { fields, append, remove } = useFieldArray({ control, name: 'acts', keyName: 'rowKey' });
  const [acts, signupAnswers] = useWatch({ control, name: ['acts', 'answers'] });
  // At least one act she can still change must stay (the server asks for one).
  const changeable = (acts ?? []).filter(act => act.editable).length;

  return (
    <section className='grid gap-4' aria-labelledby='signup-acts-title'>
      <div className='grid gap-1'>
        <h3 id='signup-acts-title' className='m-0 text-base font-semibold'>
          {t('eventos:participation.acts.title', { count: fields.length })}
        </h3>
        <p className='m-0 text-xs text-muted-foreground'>{t('eventos:participation.acts.hint')}</p>
      </div>
      {fields.map((row, index) => {
        const act = acts?.[index] ?? row;
        const canRemove = act.editable && (act.status === 'new' || act.removable) && changeable > 1;

        return (
          <div key={row.rowKey} className={cn('grid gap-4 p-4 sm:p-5', EVENT_CARD)}>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <div className='flex flex-wrap items-center gap-2'>
                <h4 className='m-0 text-sm font-semibold'>
                  {t('eventos:participation.acts.number', { number: index + 1 })}
                </h4>
                {act.status !== 'new' ? <ActStatusBadge status={act.status} /> : null}
              </div>
              {canRemove ? (
                <Button
                  type='button'
                  variant='text'
                  color='alert'
                  size='small'
                  aria-label={t('eventos:participation.acts.removeNumber', { number: index + 1 })}
                  onClick={() => remove(index)}
                >
                  {t('eventos:participation.acts.remove')}
                </Button>
              ) : null}
            </div>
            {act.editable ? (
              <div className='grid gap-4'>
                <DynamicFormSections
                  control={control}
                  name={`acts.${index}.answers`}
                  items={visibleActFields(actFields, signupAnswers ?? {}, act.answers)}
                />
              </div>
            ) : (
              <div className='grid gap-2'>
                <p className='m-0 text-sm font-medium'>{act.title ?? answerText(null, t)}</p>
                <p className='m-0 text-xs text-muted-foreground'>
                  {t(
                    act.status === 'not_approved'
                      ? 'eventos:participation.acts.finalNotApproved'
                      : 'eventos:participation.acts.locked',
                  )}
                </p>
              </div>
            )}
          </div>
        );
      })}
      <div>
        <Button type='button' variant='outlined' color='primary' onClick={() => append(newActDraft(actFields))}>
          <LuPlus className='size-4' aria-hidden />
          {t('eventos:participation.acts.add')}
        </Button>
      </div>
    </section>
  );
}
