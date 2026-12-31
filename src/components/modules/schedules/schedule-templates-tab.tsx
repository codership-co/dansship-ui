import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { SpecialDates } from './special-dates';
import { TemplateEditor, type ScheduleCatalog } from './template-editor';
import { TemplateNameDialog } from './template-name-dialog';

import { SpinnerLoader } from '@components/loaders';
import { ConfirmDialog } from '@components/modals';
import { DansshipAPI, type ScheduleTemplateSummary } from '@core/api';
import { useScheduleAction, useScheduleTemplates } from '@hooks';

const TEMPLATE_PARAM = 'template';

interface ScheduleTemplatesTabProps extends ScheduleCatalog {
  isPhone: boolean;
}

/** «Plantillas»: the base weeks, the holidays and the special dates (ADR-092). */
export function ScheduleTemplatesTab({ isPhone, ...catalog }: ScheduleTemplatesTabProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const templateId = searchParams.get(TEMPLATE_PARAM);

  const openTemplate = (id: string | null) =>
    setSearchParams(current => {
      const next = new URLSearchParams(current);

      if (id) {
        next.set(TEMPLATE_PARAM, id);
      } else {
        next.delete(TEMPLATE_PARAM);
      }

      return next;
    });

  if (templateId) {
    return <TemplateEditor {...catalog} templateId={templateId} isPhone={isPhone} onBack={() => openTemplate(null)} />;
  }

  return (
    <div className='grid grid-cols-1 gap-5'>
      <TemplateList onOpen={openTemplate} />
      <SpecialDates />
    </div>
  );
}

function TemplateList({ onOpen }: { onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const { templates, hasFailed, reFetch } = useScheduleTemplates();
  const { run, isRunning } = useScheduleAction();
  const [isCreating, setIsCreating] = useState(false);
  const [deleting, setDeleting] = useState<ScheduleTemplateSummary | null>(null);

  const activate = async (id: string) => {
    await run(() => DansshipAPI.scheduleTemplatesAdmin.activate(id), {
      success: 'schedules:templates.activated',
      failed: 'schedules:templates.failed',
    });
    void reFetch();
  };

  const remove = async () => {
    if (!deleting) return;

    const { ok } = await run(() => DansshipAPI.scheduleTemplatesAdmin.remove(deleting.id), {
      success: 'schedules:templates.deleted',
      failed: 'schedules:templates.failed',
    });

    if (ok) {
      setDeleting(null);
    }

    void reFetch();
  };

  return (
    <section
      className='grid grid-cols-1 gap-4 rounded-lg border border-border bg-white p-4 sm:p-6'
      aria-label={t('schedules:templates.title')}
    >
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='min-w-0 flex-[1_1_18rem]'>
          <h3 className='m-0 text-primary'>{t('schedules:templates.title')}</h3>
          <p className='m-0 text-sm text-muted-foreground'>{t('schedules:templates.help')}</p>
        </div>
        <Button color='primary' variant='solid' type='button' onClick={() => setIsCreating(true)}>
          {t('schedules:templates.new')}
        </Button>
      </div>

      {hasFailed ? (
        <p role='alert' className='m-0 text-sm text-muted-foreground'>
          {t('schedules:templates.loadFailed')}
        </p>
      ) : null}
      {!templates && !hasFailed ? (
        <div className='flex justify-center py-6'>
          <SpinnerLoader />
        </div>
      ) : null}
      {templates?.length === 0 ? (
        <p className='m-0 text-sm text-muted-foreground'>{t('schedules:templates.empty')}</p>
      ) : null}
      {templates?.length && !templates.some(item => item.is_active) ? (
        <p className='m-0 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900'>
          {t('schedules:templates.noneActive')}
        </p>
      ) : null}

      {templates?.length ? (
        <ul className='m-0 list-none divide-y divide-border p-0'>
          {templates.map(item => (
            <li key={item.id} className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3'>
              <div className='min-w-0 flex-[1_1_16rem] text-sm'>
                <p className='m-0 font-semibold break-words'>
                  {item.name}
                  {item.is_active ? (
                    <span className='ml-2 rounded-full bg-green-100 px-2 py-1 text-xs font-normal text-green-800'>
                      {t('schedules:templates.active')}
                    </span>
                  ) : null}
                </p>
                <p className='m-0 text-muted-foreground'>
                  {t('schedules:templates.perWeek', { count: item.class_count })}
                </p>
              </div>
              <div className='flex flex-wrap gap-2'>
                <Button color='primary' variant='outlined' size='small' type='button' onClick={() => onOpen(item.id)}>
                  {t('common:edit')}
                </Button>
                {item.is_active ? null : (
                  <>
                    <Button
                      color='primary'
                      variant='text'
                      size='small'
                      type='button'
                      disabled={isRunning}
                      onClick={() => void activate(item.id)}
                    >
                      {t('schedules:templates.activate')}
                    </Button>
                    <Button
                      color='alert'
                      variant='text'
                      size='small'
                      type='button'
                      disabled={isRunning}
                      onClick={() => setDeleting(item)}
                    >
                      {t('common:delete')}
                    </Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {isCreating ? (
        <TemplateNameDialog onClose={() => setIsCreating(false)} onSaved={template => onOpen(template.id)} />
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={open => !open && setDeleting(null)}
        onConfirm={remove}
        title={t('schedules:templates.deleteTitle')}
        description={t('schedules:templates.deleteConfirm', { name: deleting?.name })}
        confirmLabel={t('common:delete')}
        cancelLabel={t('common:cancel')}
        loadingLabel={t('common:deleting')}
        confirmVariant='destructive'
        isLoading={isRunning}
      />
    </section>
  );
}
