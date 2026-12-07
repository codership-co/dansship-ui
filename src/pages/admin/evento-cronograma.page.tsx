import { useParams } from 'react-router';

import { EventScheduleTablet } from '@components/modules/admin-eventos';
import { FEATURE_FLAG, SecurityGuard } from '@contexts';
import { PageURLS } from '@core/constants';
import { AdminPermissions } from '@core/permissions';

/** «Ver en tablet»: the event's running order, full screen, for the admin who coordinates the show. */
function AdminEventoCronogramaPage() {
  const { eventId = '' } = useParams();

  return <EventScheduleTablet eventId={eventId} />;
}

export const SecureAdminEventoCronogramaPage = SecurityGuard(AdminEventoCronogramaPage, {
  featureFlags: [FEATURE_FLAG.areAdminPagesEnabled],
  orPermissions: AdminPermissions.eventos,
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
