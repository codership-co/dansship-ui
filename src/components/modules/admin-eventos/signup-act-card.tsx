import { Button } from 'polpo/components';
import { useTranslation } from 'react-i18next';

import { AdminFileAnswer } from './admin-file-answer';

import { ActStatusBadge } from '@components/modules/event-participation/act-status-badge';
import { Card, CardContent, CardHeader, CardTitle, Label, Textarea } from '@components/ui';
import { answerText, type ActDecision, type AdminSignupAct } from '@core/api';

interface SignupActCardProps {
  signupId: string;
  act: AdminSignupAct;
  /** The decision marked and not saved yet. */
  mark: ActDecision | null;
  onMark: (decision: ActDecision | null) => void;
  /** The act's announcement copies being edited (saved with the signup's notes). */
  copies: Record<string, string>;
  onCopy: (key: string, value: string) => void;
  /** A cancelled event takes no decisions. */
  decisionsLocked: boolean;
}

/** One act («número») in the admin detail: what was sent for it, its copy and its own decision. */
export function SignupActCard({ signupId, act, mark, onMark, copies, onCopy, decisionsLocked }: SignupActCardProps) {
  const { t } = useTranslation();
  const final = act.status === 'not_approved';
  const label = (key: string) => act.answers.find(item => item.key === key)?.label ?? key;
  const title = act.title
    ? t('eventos:participation.acts.numberTitle', { number: act.number, title: act.title })
    : t('eventos:participation.acts.number', { number: act.number });

  return (
    <Card>
      <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-2'>
        <CardTitle>{title}</CardTitle>
        <ActStatusBadge status={act.status} />
      </CardHeader>
      <CardContent className='grid gap-4'>
        <dl className='m-0 grid gap-3 sm:grid-cols-2'>
          {act.answers.map(item => (
            <div key={item.key} className='grid min-w-0 gap-0.5'>
              <dt className='text-xs font-semibold text-muted-foreground'>{item.label}</dt>
              <dd className='m-0 text-sm break-words whitespace-pre-wrap'>{answerText(item.value, t)}</dd>
              {item.kind === 'file' ? (
                <AdminFileAnswer signupId={signupId} fieldKey={item.key} value={item.value} actId={act.id} />
              ) : null}
            </div>
          ))}
        </dl>
        {act.editable_copy_fields.map(key => (
          <div key={key} className='grid gap-2'>
            <Label htmlFor={`copy-${act.id}-${key}`}>
              {t('eventos:participation.acts.copyLabel', { label: label(key) })}
            </Label>
            <Textarea
              id={`copy-${act.id}-${key}`}
              rows={4}
              maxLength={1000}
              value={copies[key] ?? ''}
              onChange={change => onCopy(key, change.target.value)}
            />
            <small className='text-xs text-muted-foreground'>
              {t('eventos:participation.detail.copyHint', { count: (copies[key] ?? '').length })}
            </small>
          </div>
        ))}
        {final ? (
          <p className='m-0 text-sm text-muted-foreground'>{t('eventos:participation.acts.adminFinal')}</p>
        ) : decisionsLocked ? null : (
          <div
            className='flex flex-wrap items-center justify-end gap-2'
            role='group'
            aria-label={t('eventos:participation.acts.decisionFor', { number: act.number })}
          >
            {mark ? (
              <>
                <span className='text-xs text-muted-foreground'>{t(`eventos:participation.acts.marked.${mark}`)}</span>
                <Button type='button' variant='text' color='primary' size='small' onClick={() => onMark(null)}>
                  {t('eventos:participation.acts.undo')}
                </Button>
              </>
            ) : null}
            <Button
              type='button'
              variant={mark === 'approve' ? 'solid' : 'outlined'}
              color='primary'
              size='small'
              aria-pressed={mark === 'approve'}
              disabled={act.status === 'approved'}
              onClick={() => onMark(mark === 'approve' ? null : 'approve')}
            >
              {t(
                act.status === 'approved'
                  ? 'eventos:participation.acts.approved'
                  : 'eventos:participation.acts.approve',
              )}
            </Button>
            <Button
              type='button'
              variant={mark === 'reject' ? 'solid' : 'outlined'}
              color='alert'
              size='small'
              aria-pressed={mark === 'reject'}
              onClick={() => onMark(mark === 'reject' ? null : 'reject')}
            >
              {t('eventos:participation.acts.reject')}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
