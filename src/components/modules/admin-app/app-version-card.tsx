import { Button } from 'polpo/components';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { rewardErrorText as apiErrorText } from '../rewards';

import { requestableVersions, weekdayAndDay } from './app-update.helpers';
import { RequestUpdateDialog } from './request-update-dialog';

import { ConfirmDialog } from '@components/modals';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@components/ui';
import { DansshipAPI, type AppPlatform, type AppVersionStatus } from '@core/api';
import { cn, formatDateTime } from '@helpers';
import { useAppVersions, useCallablePromise } from '@hooks';

/** The app is only on iPhone for now; the API already handles both. */
const PLATFORM: AppPlatform = 'ios';

const STATUS_CLASS: Record<AppVersionStatus, string> = {
  ok: 'bg-active-100 text-active-800',
  update_soon: 'bg-warning-100 text-warning-900',
  update_required: 'bg-alert-100 text-alert-800',
};

const BANNER = 'flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3.5 text-sm';

/** «Versión de la app»: who uses each version, and from which one the app lets people in (ADR-097). */
export function AppVersionCard() {
  const { t, i18n } = useTranslation();
  const { policy, failed, isLoading, reload } = useAppVersions(PLATFORM);
  const [storeUrl, setStoreUrl] = useState('');
  const [isRequesting, setIsRequesting] = useState(false);
  const [removing, setRemoving] = useState<'notice' | 'block' | null>(null);
  const { call: saveStoreUrl, isLoading: isSavingUrl } = useCallablePromise((url: string) =>
    DansshipAPI.appVersionsAdmin.setStoreUrl(PLATFORM, url),
  );
  const { call: remove, isLoading: isRemoving } = useCallablePromise((what: 'notice' | 'block') =>
    what === 'notice'
      ? DansshipAPI.appVersionsAdmin.removeNotice(PLATFORM)
      : DansshipAPI.appVersionsAdmin.removeBlock(PLATFORM),
  );
  const savedUrl = policy?.store_url ?? '';

  useEffect(() => setStoreUrl(savedUrl), [savedUrl]);

  const submitStoreUrl = async () => {
    const { ok, error } = await saveStoreUrl(storeUrl.trim());

    if (!ok) {
      toast.error(apiErrorText(i18n, error, 'admin:app.saveError'));

      return;
    }

    toast.success(t('admin:app.storeSaved'));
    void reload();
  };

  const confirmRemove = async () => {
    if (!removing) return;

    const { ok, error } = await remove(removing);

    if (!ok) {
      toast.error(apiErrorText(i18n, error, 'admin:app.saveError'));

      return;
    }

    toast.success(t(`admin:app.remove.${removing}.saved`));
    setRemoving(null);
    void reload();
  };

  const canRequest = policy ? requestableVersions(policy).length > 0 : false;

  return (
    <Card className='border-border bg-white text-foreground'>
      <CardHeader>
        <CardTitle>{t('admin:app.title')}</CardTitle>
        <CardDescription className='text-muted-foreground'>{t('admin:app.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        {policy ? (
          <div className='grid grid-cols-[minmax(0,1fr)] gap-5'>
            {policy.minimum_version ? (
              <div className={cn(BANNER, 'bg-alert-50 text-alert-800')}>
                <span className='min-w-0 flex-1 basis-60'>
                  <strong>{t('admin:app.blockActive')}</strong>{' '}
                  {t('admin:app.blockText', { version: policy.minimum_version })}
                </span>
                <Button color='primary' variant='outlined' size='small' onClick={() => setRemoving('block')}>
                  {t('admin:app.remove.block.action')}
                </Button>
              </div>
            ) : null}
            {policy.next_minimum_version && policy.deadline ? (
              <div className={cn(BANNER, 'bg-warning-50 text-warning-900')}>
                <span className='min-w-0 flex-1 basis-60'>
                  <strong>{t('admin:app.noticeActive')}</strong>{' '}
                  {t('admin:app.noticeText', {
                    version: policy.next_minimum_version,
                    date: weekdayAndDay(policy.deadline),
                  })}
                </span>
                <Button color='primary' variant='outlined' size='small' onClick={() => setRemoving('notice')}>
                  {t('admin:app.remove.notice.action')}
                </Button>
              </div>
            ) : null}
            {!policy.minimum_version && !policy.next_minimum_version ? (
              <div className={cn(BANNER, 'bg-active-50 text-active-800')}>{t('admin:app.allWork')}</div>
            ) : null}

            {policy.versions.length > 0 ? (
              <div className='grid grid-cols-[minmax(0,1fr)] gap-3'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('admin:app.table.version')}</TableHead>
                      <TableHead className='text-right'>{t('admin:app.table.people')}</TableHead>
                      <TableHead className='pl-6'>{t('admin:app.table.status')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {policy.versions.map(item => (
                      <TableRow key={item.version}>
                        <TableCell className='font-semibold'>{item.version}</TableCell>
                        <TableCell className='text-right'>{item.people}</TableCell>
                        <TableCell className='pl-6'>
                          <Badge className={STATUS_CLASS[item.status]}>{t(`admin:app.status.${item.status}`)}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <p className='m-0 text-[13px] text-muted-foreground'>
                  {t('admin:app.window', { days: policy.active_window_days })}
                </p>
              </div>
            ) : (
              <p className='m-0 text-sm text-muted-foreground'>{t('admin:app.empty')}</p>
            )}

            <form
              noValidate
              className='flex flex-wrap items-end gap-3'
              onSubmit={event => {
                event.preventDefault();
                void submitStoreUrl();
              }}
            >
              <div className='grid flex-1 basis-60 gap-1.5'>
                <Label htmlFor='app-store-url'>{t('admin:app.store')}</Label>
                <Input
                  id='app-store-url'
                  type='url'
                  maxLength={300}
                  placeholder='https://apps.apple.com/…'
                  value={storeUrl}
                  onChange={event => setStoreUrl(event.target.value)}
                />
              </div>
              <Button
                type='submit'
                color='primary'
                variant='outlined'
                size='small'
                disabled={!storeUrl.trim() || storeUrl.trim() === savedUrl || isSavingUrl}
              >
                {t(isSavingUrl ? 'admin:app.saving' : 'admin:app.saveStore')}
              </Button>
            </form>

            <div className='flex flex-col items-stretch gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:justify-between'>
              <span className='text-[13px] text-muted-foreground'>
                {!savedUrl
                  ? t('admin:app.needsStore')
                  : !canRequest
                    ? t('admin:app.needsVersion')
                    : policy.updated_at
                      ? t('admin:app.updated', {
                          date: formatDateTime(policy.updated_at, i18n.language),
                          name: policy.updated_by_name ?? t('admin:app.someone'),
                        })
                      : null}
              </span>
              <Button
                color='primary'
                variant='solid'
                disabled={!savedUrl || !canRequest}
                onClick={() => setIsRequesting(true)}
              >
                {t('admin:app.request')}
              </Button>
            </div>
          </div>
        ) : failed ? (
          <div role='alert' className='flex flex-wrap items-center justify-between gap-3 text-sm text-alert-700'>
            <span>{t('admin:app.loadError')}</span>
            <Button color='primary' variant='outlined' size='small' disabled={isLoading} onClick={() => void reload()}>
              {t('admin:app.retry')}
            </Button>
          </div>
        ) : (
          <div className='grid gap-4' aria-busy='true' aria-label={t('admin:app.loading')}>
            <div className='h-12 animate-pulse rounded-lg bg-muted' />
            <div className='h-32 animate-pulse rounded-lg bg-muted' />
            <div className='h-11 animate-pulse rounded-2xl bg-muted' />
          </div>
        )}
      </CardContent>

      {policy && isRequesting ? (
        <RequestUpdateDialog
          platform={PLATFORM}
          policy={policy}
          onClose={() => setIsRequesting(false)}
          onSaved={() => {
            setIsRequesting(false);
            void reload();
          }}
        />
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={open => !open && setRemoving(null)}
        onConfirm={confirmRemove}
        title={t(`admin:app.remove.${removing ?? 'notice'}.title`)}
        description={t(`admin:app.remove.${removing ?? 'notice'}.text`, { version: policy?.minimum_version })}
        confirmLabel={t(`admin:app.remove.${removing ?? 'notice'}.action`)}
        cancelLabel={t('admin:app.cancel')}
        isLoading={isRemoving}
        loadingLabel={t('admin:app.saving')}
      />
    </Card>
  );
}
