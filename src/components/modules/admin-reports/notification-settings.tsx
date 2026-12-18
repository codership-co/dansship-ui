import { Button } from 'polpo/components';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { SpinnerLoader } from '@components/loaders';
import { Card, Switch, Label, Input, CardContent, CardHeader, CardTitle, CardDescription } from '@components/ui';
import { DansshipAPI, type NotificationConfig, type UpdateNotificationConfigPayload } from '@core/api';
import { useCallablePromise, usePromise } from '@hooks';

export function NotificationSettings() {
  const { t } = useTranslation();

  const { response: configs, isLoading } = usePromise(() => DansshipAPI.notificationsAdmin.getConfigs());

  const { call: updateConfigPromise } = useCallablePromise((type: string, payload: UpdateNotificationConfigPayload) =>
    DansshipAPI.notificationsAdmin.updateConfig(type, payload),
  );

  // What the API answered to each change, on top of the list loaded at first.
  const [updatedConfigs, setUpdatedConfigs] = useState<Record<string, NotificationConfig>>({});
  const items = configs?.data?.map(config => updatedConfigs[config.type] ?? config) ?? [];

  const updateConfig = useCallback(
    async (config: NotificationConfig, changes: Partial<UpdateNotificationConfigPayload>) => {
      const { ok, data } = await updateConfigPromise(config.type, {
        enabled: config.enabled,
        lead_time_hours: config.lead_time_hours,
        lead_time_days: config.lead_time_days,
        ...changes,
      });

      if (ok && data) {
        setUpdatedConfigs(current => ({ ...current, [config.type]: data }));
        toast.success(t('notifications:configUpdated'));
      } else {
        toast.error(t('notifications:configUpdateFailed'));
      }

      return ok;
    },
    [t, updateConfigPromise],
  );

  // Track local edits before saving
  const [editingType, setEditingType] = useState<string | null>(null);
  const [leadTime, setLeadTime] = useState<number>(0);

  const startEditing = (config: NotificationConfig) => {
    setEditingType(config.type);
    setLeadTime(config.lead_time_hours ?? 0);
  };

  const saveLeadTime = async (config: NotificationConfig) => {
    const saved = await updateConfig(config, { lead_time_hours: Math.max(0, Math.round(leadTime)) });

    if (saved) {
      setEditingType(null);
    }
  };

  if (isLoading) {
    return (
      <div className='flex justify-center py-12'>
        <SpinnerLoader />
      </div>
    );
  }

  return (
    <Card className='border-gray-200 shadow-sm'>
      <CardHeader className='border-b border-gray-100 bg-gray-50/50 pb-4'>
        <CardTitle className='text-lg text-gray-800'>{t('notifications:settingsTitle')}</CardTitle>

        <CardDescription>{t('notifications:settingsDesc')}</CardDescription>
      </CardHeader>

      <CardContent className='pt-6'>
        <div className='space-y-6'>
          {items.map(config =>
            (() => {
              const isEnabled = config.enabled;

              return (
                <div
                  key={config.type}
                  className='flex flex-col justify-between gap-4 rounded-lg border bg-white p-4 shadow-sm sm:flex-row sm:items-center'
                >
                  <div className='flex-1'>
                    <Label className='text-base font-semibold capitalize text-gray-900'>
                      {config.type.replace(/_/g, ' ')}
                    </Label>

                    <p className='mt-1 text-sm text-gray-500'>{config.description}</p>

                    {config.uses_lead_time_hours && (
                      <div className='mt-3 flex items-center gap-2'>
                        <span className='text-sm text-gray-600'>{t('notifications:leadTime')}</span>

                        {editingType === config.type ? (
                          <div className='flex items-center gap-2'>
                            <Input
                              type='number'
                              min={0}
                              step={1}
                              aria-label={t('notifications:leadTime')}
                              className='h-8 w-24'
                              value={leadTime}
                              onChange={e => setLeadTime(Number(e.target.value))}
                            />

                            <span className='text-sm text-gray-500'>{t('notifications:hoursUnit')}</span>

                            <Button
                              color='secondary'
                              variant='solid'
                              size='small'
                              onClick={() => void saveLeadTime(config)}
                              className='h-8'
                            >
                              {t('common:save')}
                            </Button>

                            <Button
                              color='primary'
                              variant='text'
                              size='small'
                              onClick={() => setEditingType(null)}
                              className='h-8'
                            >
                              {t('common:cancel')}
                            </Button>
                          </div>
                        ) : (
                          <div className='flex items-center gap-2'>
                            <span className='font-medium text-gray-900'>
                              {t('notifications:leadTimeHours', { count: config.lead_time_hours ?? 0 })}
                            </span>

                            <Button
                              color='primary'
                              variant='text'
                              size='small'
                              onClick={() => startEditing(config)}
                              className='h-6 px-2 text-purple-600'
                            >
                              {t('common:edit')}
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className='shrink-0 flex items-center space-x-2'>
                    <Switch
                      checked={isEnabled}
                      onCheckedChange={checked => void updateConfig(config, { enabled: checked })}
                      id={`switch-${config.type}`}
                    />

                    <Label htmlFor={`switch-${config.type}`} className='cursor-pointer'>
                      {isEnabled ? t('common:enabled') : t('common:disabled')}
                    </Label>
                  </div>
                </div>
              );
            })(),
          )}

          {!configs?.data ||
            (configs?.data?.length === 0 && (
              <div className='py-8 text-center text-gray-500'>{t('notifications:noConfigsFound')}</div>
            ))}
        </div>
      </CardContent>
    </Card>
  );
}
