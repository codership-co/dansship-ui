import { isValid, parseISO } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { SectionHeading } from '@components/containers';
import { ScheduleTemplatesTab, ScheduleWeeksTab, WeekNavigator } from '@components/modules';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@components/ui';
import { FEATURE_FLAG, SecurityGuard, useOrPermissions } from '@contexts';
import { DansshipAPI } from '@core/api';
import { PageURLS } from '@core/constants';
import { AdminPermissions } from '@core/permissions';
import { getMonday } from '@helpers';
import { useClasses, useMediaQuery, usePromise, useRooms } from '@hooks';

const WEEKS_TAB = 'weeks';
const TEMPLATES_TAB = 'templates';

/** The Monday of the week in the link of the draft email, or of this week. */
function resolveWeek(value: string | null): string {
  const date = value ? parseISO(value) : new Date();

  return getMonday(isValid(date) ? date : new Date());
}

function AdminScheduleBuilderPage() {
  const { t } = useTranslation();
  const isPhone = !useMediaQuery('(min-width: 768px)');
  const canManageTemplates = useOrPermissions(AdminPermissions.scheduleManage);
  const [searchParams, setSearchParams] = useSearchParams();
  const week = resolveWeek(searchParams.get('week'));
  const tab = canManageTemplates && searchParams.get('tab') === TEMPLATES_TAB ? TEMPLATES_TAB : WEEKS_TAB;
  const { rooms } = useRooms();
  const { classes } = useClasses();
  const { response: instructors } = usePromise(() => DansshipAPI.instructorsAdmin.getInstructors());
  const catalog = { rooms, classes, instructors: instructors?.data ?? [] };
  const setWeek = (value: string) => setSearchParams({ week: value }, { replace: true });

  return (
    <div className='max-w-350 mx-auto py-8 px-4 pt-20'>
      <div className='mb-4 flex flex-col gap-4 md:flex-row md:items-end md:justify-between'>
        <SectionHeading
          className='mb-0'
          title={t('schedules:builderTitle')}
          subtitle={isPhone ? undefined : t('schedules:builderSubtitle')}
        />
        {tab === WEEKS_TAB && !isPhone ? <WeekNavigator week={week} onWeekChange={setWeek} /> : null}
      </div>

      <Tabs
        value={tab}
        onValueChange={value =>
          setSearchParams(value === TEMPLATES_TAB ? { week, tab: value } : { week }, { replace: true })
        }
      >
        {canManageTemplates ? (
          <TabsList
            aria-label={t('schedules:tabs.label')}
            className='mb-2 h-auto! border border-gray-200 bg-white shadow-sm max-md:w-full'
          >
            {[WEEKS_TAB, TEMPLATES_TAB].map(value => (
              <TabsTrigger key={value} value={value} className='min-h-9 px-4 max-md:min-h-11'>
                {t(`schedules:tabs.${value}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        ) : null}
        <TabsContent value={WEEKS_TAB}>
          <ScheduleWeeksTab {...catalog} isPhone={isPhone} week={week} onWeekChange={setWeek} />
        </TabsContent>
        {canManageTemplates ? (
          <TabsContent value={TEMPLATES_TAB}>
            <ScheduleTemplatesTab {...catalog} isPhone={isPhone} />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}

export const SecureAdminScheduleBuilderPage = SecurityGuard(AdminScheduleBuilderPage, {
  featureFlags: [FEATURE_FLAG.areAdminPagesEnabled],
  orPermissions: AdminPermissions.scheduleBuilder,
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
