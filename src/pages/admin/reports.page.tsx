import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { SectionHeading } from '@components/containers';
import {
  AccountDeletions,
  BirthdayReport,
  ClassFeedbackTable,
  FinancialReports,
  InstructorPerformanceTable,
  NotificationSettings,
  OperationalDashboard,
  StudentReports,
  StudioRentalReports,
  EventReports,
  InstructorConfirmationSettingsCard,
} from '@components/modules';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@components/ui';
import { FEATURE_FLAG, SecurityGuard, useOrPermissions } from '@contexts';
import { PageURLS } from '@core/constants';
import { AdminPermissions, PERMISSION } from '@core/permissions';

function AdminReportsPage() {
  const { t } = useTranslation();
  const canOperations = useOrPermissions(AdminPermissions.reports);
  const canFinance = useOrPermissions(AdminPermissions.financialReports);
  const canStudents = useOrPermissions(AdminPermissions.studentReports);
  const canInstructors = useOrPermissions(AdminPermissions.instructorReports);
  const canRentals = useOrPermissions(AdminPermissions.studioRentalReports);
  const canEventReports = useOrPermissions(AdminPermissions.eventReports);
  const canClassFeedback = useOrPermissions(AdminPermissions.classFeedback);
  const canAccountDeletions = useOrPermissions(AdminPermissions.accountDeletions);
  const canNotifications = useOrPermissions(AdminPermissions.notifications);

  const tabs = useMemo(
    () =>
      [
        canOperations ? { value: 'operations', label: t('admin:reports.tabs.operations') } : null,
        canFinance ? { value: 'finance', label: t('admin:reports.tabs.finance') } : null,
        canStudents ? { value: 'students', label: t('admin:reports.tabs.students') } : null,
        canStudents ? { value: 'birthdays', label: t('admin:reports.tabs.birthdays') } : null,
        canInstructors ? { value: 'instructors', label: t('admin:reports.tabs.instructors') } : null,
        canClassFeedback
          ? {
              value: 'class-feedback',
              label: t('admin:reports.tabs.classFeedback'),
            }
          : null,
        canRentals ? { value: 'rentals', label: t('admin:reports.tabs.rentals') } : null,
        canEventReports ? { value: 'eventos', label: t('admin:reports.tabs.eventos') } : null,
        canAccountDeletions ? { value: 'account-deletions', label: t('admin:reports.tabs.accountDeletions') } : null,
        canNotifications
          ? {
              value: 'notifications',
              label: t('admin:reports.tabs.notifications'),
            }
          : null,
      ].filter((tab): tab is { value: string; label: string } => tab !== null),
    [
      canAccountDeletions,
      canClassFeedback,
      canFinance,
      canInstructors,
      canNotifications,
      canOperations,
      canRentals,
      canStudents,
      canEventReports,
      t,
    ],
  );
  const [searchParams, setSearchParams] = useSearchParams();
  const defaultTab = tabs[0]?.value ?? 'operations';
  // The tab lives in `?tab=` (e.g. the Vista 360 link to the WhatsApp general rule).
  const tab = searchParams.get('tab') ?? defaultTab;
  const setTab = (value: string) => setSearchParams({ tab: value }, { replace: true });
  const activeTab = tabs.some(item => item.value === tab) ? tab : defaultTab;

  return (
    <div className='max-w-7xl mx-auto py-8 px-4 pt-20'>
      <SectionHeading title={t('admin:reports.title')} subtitle={t('admin:reports.subtitle')} />

      <Tabs value={activeTab} onValueChange={setTab} className='w-full'>
        <TabsList className='mb-4 bg-white border border-gray-200 shadow-sm flex-wrap group-data-[orientation=horizontal]/tabs:h-auto gap-1 p-1'>
          {tabs.map(item => (
            <TabsTrigger key={item.value} value={item.value}>
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {canOperations && (
          <TabsContent value='operations' className='outline-none'>
            <OperationalDashboard />
          </TabsContent>
        )}
        {canFinance && (
          <TabsContent value='finance' className='outline-none'>
            <FinancialReports />
          </TabsContent>
        )}
        {canStudents && (
          <TabsContent value='students' className='outline-none'>
            <StudentReports />
          </TabsContent>
        )}
        {canStudents && (
          <TabsContent value='birthdays' className='outline-none'>
            <BirthdayReport />
          </TabsContent>
        )}
        {canInstructors && (
          <TabsContent value='instructors' className='outline-none'>
            <InstructorPerformanceTable />
          </TabsContent>
        )}
        {canClassFeedback && (
          <TabsContent value='class-feedback' className='outline-none'>
            <ClassFeedbackTable />
          </TabsContent>
        )}
        {canRentals && (
          <TabsContent value='rentals' className='outline-none'>
            <StudioRentalReports />
          </TabsContent>
        )}
        {canEventReports && (
          <TabsContent value='eventos' className='outline-none'>
            <EventReports />
          </TabsContent>
        )}
        {canAccountDeletions && (
          <TabsContent value='account-deletions' className='outline-none'>
            <AccountDeletions />
          </TabsContent>
        )}
        {canNotifications && (
          <TabsContent value='notifications' className='grid gap-6 outline-none'>
            <InstructorConfirmationSettingsCard />
            <NotificationSettings />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

export const SecureAdminReportsPage = SecurityGuard(AdminReportsPage, {
  featureFlags: [FEATURE_FLAG.areAdminPagesEnabled],
  orPermissions: [
    PERMISSION.REPORT_READ,
    PERMISSION.FINANCIAL_REPORT_READ,
    PERMISSION.STUDENT_REPORT_READ,
    PERMISSION.INSTRUCTOR_REPORT_READ,
    PERMISSION.CLASS_FEEDBACK_READ,
    PERMISSION.STUDIO_RENTAL_REPORT_READ,
    PERMISSION.EVENT_REPORT_READ,
    PERMISSION.ACCOUNT_DELETION_RESOLVE,
    PERMISSION.NOTIFICATION_MANAGE,
  ],
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
