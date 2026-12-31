import { Button } from 'polpo/components';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';

import { AdminPageLayout } from '@components/layouts';
import { SpinnerLoader } from '@components/loaders';
import { AdminClassRoster, OverCapacityBadge, RefundClassCreditsDialog } from '@components/modules';
import { FEATURE_FLAG, SecurityGuard, useOrPermissions } from '@contexts';
import { DansshipAPI } from '@core/api';
import { PageURLS } from '@core/constants';
import { AdminPermissions } from '@core/permissions';
import { countEnrolled, splitRosterAttendees } from '@helpers';
import { usePromise } from '@hooks';

function AdminClassRosterPage() {
  const { t } = useTranslation();
  const { classId = '' } = useParams<{ classId: string }>();
  const [isRefundOpen, setIsRefundOpen] = useState(false);
  const canRefundCredits = useOrPermissions(AdminPermissions.classCreditRefund);
  const { response, isLoading, error, reFetch } = usePromise(
    () => DansshipAPI.bookingsAdmin.getAdminClassRoster(classId),
    !!classId,
  );
  const roster = response?.data;
  const { students } = splitRosterAttendees(roster?.enrolled ?? []);
  const capacity = roster?.capacity ?? 0;
  const hasError = Boolean(error) || Boolean(response && !response.ok);
  const refundableCount = roster?.refundable_count ?? 0;
  const canRefundClass = canRefundCredits && refundableCount > 0;

  return (
    <AdminPageLayout
      className='max-sm:[&>header>div]:flex-wrap'
      title={t('admin:roster.title')}
      dataComponent='AdminClassRosterPage'
      actions={
        <div className='flex flex-wrap items-center justify-end gap-2 [&_button]:whitespace-normal'>
          {canRefundClass ? (
            <Button color='primary' size='small' variant='flat' onClick={() => setIsRefundOpen(true)}>
              {t('admin:roster.refundCredits')}
            </Button>
          ) : null}
          <Link to={PageURLS.admin.users} viewTransition>
            <Button color='primary' size='small' variant='flat'>
              {t('admin:users.details.backToList')}
            </Button>
          </Link>
        </div>
      }
    >
      {isLoading ? (
        <div className='grid place-content-center py-16'>
          <SpinnerLoader message={t('admin:roster.loading')} />
        </div>
      ) : hasError || !roster ? (
        <p className='py-12 text-center text-sm text-muted-foreground'>{t('admin:roster.notFound')}</p>
      ) : (
        <div className='grid grid-cols-1 gap-3'>
          <h5 className='flex flex-wrap items-center gap-2 text-sm font-semibold'>
            {t('admin:roster.enrolled', { count: countEnrolled(students), capacity })}
            <OverCapacityBadge enrolled={countEnrolled(students)} capacity={capacity} />
          </h5>
          <AdminClassRoster roster={roster} onAttendanceUpdated={() => void reFetch()} />
        </div>
      )}
      {classId && canRefundClass ? (
        <RefundClassCreditsDialog
          classId={classId}
          open={isRefundOpen}
          onOpenChange={setIsRefundOpen}
          refundableCount={refundableCount}
          onRefunded={() => void reFetch()}
        />
      ) : null}
    </AdminPageLayout>
  );
}

export const SecureAdminClassRosterPage = SecurityGuard(AdminClassRosterPage, {
  featureFlags: [FEATURE_FLAG.areAdminPagesEnabled],
  orPermissions: AdminPermissions.bookings,
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
