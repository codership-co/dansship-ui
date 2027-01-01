import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router';

import { AdminPageLayout } from '@components/layouts';
import {
  AdminPaymentList,
  UserBenefitsTab,
  UserBookingsTab,
  UserChannelsSection,
  UserDetails,
  UserDetailsActions,
  UserDetailsHeader,
  UserInstructorClassesTab,
  UserInstructorCsatTab,
  UserStudentCsatTab,
  UserNotesTab,
  UserPaymentDocumentsTab,
  UserRolesManager,
  UserSubscriptionsTab,
  UserWalletTab,
  UserRecoveriesTab,
  UserRewardsTab,
  UserEventsTab,
  UserRegistrationActions,
  UserFamilyTab,
} from '@components/modules';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@components/ui';
import { FEATURE_FLAG, SecurityGuard, useAuth, useOrPermissions } from '@contexts';
import { DansshipAPI } from '@core/api';
import { PageURLS } from '@core/constants';
import { AdminPermissions, PERMISSION, ROLE } from '@core/permissions';
import { sizedImage } from '@helpers';
import { usePromise } from '@hooks';

const PROFILE_TAB = 'profile';
const SUBSCRIPTIONS_TAB = 'subscriptions';
const PAYMENTS_TAB = 'payments';
const BOOKINGS_TAB = 'bookings';
const TALLERES_TAB = 'eventos';
const BENEFITS_TAB = 'benefits';
const WALLET_TAB = 'wallet';
const NOTES_TAB = 'notes';
const PAYMENT_DOCUMENTS_TAB = 'payment-documents';
const INSTRUCTOR_CLASSES_TAB = 'instructor-classes';
const INSTRUCTOR_CSAT_TAB = 'instructor-csat';
const STUDENT_CSAT_TAB = 'student-csat';
const FAMILY_TAB = 'family';
const RECOVERIES_TAB = 'recoveries';
const REWARDS_TAB = 'rewards';

function UserDetailsPage() {
  const { t } = useTranslation();
  const { user: actor } = useAuth();
  const { userId = '' } = useParams<{ userId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { response, isLoading, error, reFetch } = usePromise(() => DansshipAPI.usersAdmin.getById(userId), !!userId);
  const user = response?.data;
  const hasError = Boolean(error) || Boolean(response && !response.ok);

  const canManageSubscriptions = useOrPermissions(AdminPermissions.subscriptions);
  const canManagePayments = useOrPermissions(AdminPermissions.payments);
  const canManageBookings = useOrPermissions(AdminPermissions.bookings);
  const canManageEventos = useOrPermissions(AdminPermissions.eventos);
  const canReadBenefits = useOrPermissions(AdminPermissions.benefits);
  const canManageWallet = useOrPermissions(AdminPermissions.wallet);
  const canManageRewards = useOrPermissions(AdminPermissions.rewards);
  const canManageUserContext = useOrPermissions(AdminPermissions.userContext);
  const canManageSchedule = useOrPermissions([PERMISSION.SCHEDULE_MANAGE]);
  const canReadPaymentDocuments = useOrPermissions([PERMISSION.INSTRUCTOR_PAYMENT_DOCUMENT_READ]);
  const canVoidPaymentDocuments = useOrPermissions([PERMISSION.INSTRUCTOR_PAYMENT_DOCUMENT_VOID]);
  const canProcessPaymentDocuments = useOrPermissions([PERMISSION.INSTRUCTOR_PAYMENT_DOCUMENT_PROCESS]);
  const canManagePayRate = useOrPermissions([PERMISSION.INSTRUCTOR_PAY_RATE_MANAGE]);
  const canReadClassFeedback = useOrPermissions(AdminPermissions.classFeedback);
  const canReadFamily = useOrPermissions([PERMISSION.FAMILY_READ]);
  const showFamily = Boolean(actor?.managedUsersEnabled) && canReadFamily;
  const { response: assignmentsResponse } = usePromise(
    () => DansshipAPI.instructorPaymentsAdmin.listUserPaymentAssignments(userId),
    Boolean(userId) && canReadPaymentDocuments,
    [userId, canReadPaymentDocuments],
  );
  const hasPaymentAssignment = (assignmentsResponse?.data?.items.length ?? 0) > 0;
  const showInstructorClasses = Boolean(user?.has_instructor_profile) && canManageSchedule;
  const showInstructorCsat = Boolean(user?.instructor_profile?.id) && canReadClassFeedback;
  const showPaymentDocuments =
    canReadPaymentDocuments &&
    (Boolean(user?.has_instructor_profile) || Boolean(user?.roles?.includes(ROLE.AREA_LEADER)) || hasPaymentAssignment);

  const requestedTabParam = searchParams.get('tab');
  const requestedTab = requestedTabParam === 'context' ? NOTES_TAB : (requestedTabParam ?? PROFILE_TAB);
  const availableTabs = [
    PROFILE_TAB,
    ...(canManageUserContext ? [NOTES_TAB] : []),
    ...(canManageSubscriptions ? [SUBSCRIPTIONS_TAB] : []),
    ...(canManagePayments ? [PAYMENTS_TAB] : []),
    ...(canManageBookings ? [BOOKINGS_TAB] : []),
    ...(canManageEventos ? [TALLERES_TAB] : []),
    ...(canReadBenefits ? [BENEFITS_TAB] : []),
    ...(canManageWallet ? [WALLET_TAB] : []),
    ...(canManagePayments ? [RECOVERIES_TAB] : []),
    ...(showPaymentDocuments ? [PAYMENT_DOCUMENTS_TAB] : []),
    ...(showInstructorClasses ? [INSTRUCTOR_CLASSES_TAB] : []),
    ...(showInstructorCsat ? [INSTRUCTOR_CSAT_TAB] : []),
    ...(canReadClassFeedback ? [STUDENT_CSAT_TAB] : []),
    ...(showFamily ? [FAMILY_TAB] : []),
    ...(canManageRewards ? [REWARDS_TAB] : []),
  ];
  const activeTab = availableTabs.includes(requestedTab) ? requestedTab : PROFILE_TAB;

  return (
    <AdminPageLayout
      title={t('admin:users.details.title')}
      dataComponent='UserDetailsPage'
      actions={
        user ? (
          <div className='flex flex-wrap items-center justify-end gap-2'>
            <UserRegistrationActions userId={userId} />
            <UserDetailsActions
              userId={userId}
              userEmail={user.email}
              roleNames={user.roles}
              isActive={user.is_active}
              hasInstructorProfile={user.has_instructor_profile}
              instructorOnboardingCompleted={user.instructor_onboarding_completed ?? false}
              instructorBusinessStatus={
                user.instructor_business_status ?? user.instructor_profile?.business_status ?? null
              }
              isSubstitute={user.instructor_profile?.is_substitute ?? false}
              onChanged={() => void reFetch()}
            />
          </div>
        ) : null
      }
    >
      <section className='grid grid-cols-1 gap-6'>
        <UserDetailsHeader
          userId={userId}
          email={user?.email}
          fullName={user?.full_name}
          photoUrl={sizedImage(user?.photo_url, user?.photo_sizes, 'small')}
          isLoading={isLoading && !user}
        />

        {hasError && !user ? (
          <UserDetails user={user} isLoading={false} hasError />
        ) : (
          <Tabs
            value={activeTab}
            onValueChange={value => {
              setSearchParams(value === PROFILE_TAB ? {} : { tab: value }, {
                replace: true,
              });
            }}
          >
            <TabsList className='mb-4 h-auto max-w-full flex-nowrap justify-start gap-1 overflow-x-auto border border-gray-200 bg-white p-1 shadow-sm [&_[data-slot=tabs-trigger]]:flex-none'>
              <TabsTrigger value={PROFILE_TAB}>{t('admin:users.details.tabs.profile')}</TabsTrigger>
              {canManageUserContext ? (
                <TabsTrigger value={NOTES_TAB}>{t('admin:users.details.tabs.notes')}</TabsTrigger>
              ) : null}
              {canManageSubscriptions ? (
                <TabsTrigger value={SUBSCRIPTIONS_TAB}>{t('admin:users.details.tabs.subscriptions')}</TabsTrigger>
              ) : null}
              {canManagePayments ? (
                <TabsTrigger value={PAYMENTS_TAB}>{t('admin:users.details.tabs.payments')}</TabsTrigger>
              ) : null}
              {canManageBookings ? (
                <TabsTrigger value={BOOKINGS_TAB}>{t('admin:users.details.tabs.bookings')}</TabsTrigger>
              ) : null}
              {canManageEventos ? (
                <TabsTrigger value={TALLERES_TAB}>{t('admin:users.details.tabs.eventos')}</TabsTrigger>
              ) : null}
              {canReadBenefits ? (
                <TabsTrigger value={BENEFITS_TAB}>{t('admin:users.details.tabs.benefits')}</TabsTrigger>
              ) : null}
              {canManageWallet ? (
                <TabsTrigger value={WALLET_TAB}>{t('admin:users.details.tabs.wallet')}</TabsTrigger>
              ) : null}
              {canManagePayments ? (
                <TabsTrigger value={RECOVERIES_TAB}>{t('recovery:admin.user.tab')}</TabsTrigger>
              ) : null}
              {showPaymentDocuments ? (
                <TabsTrigger value={PAYMENT_DOCUMENTS_TAB}>
                  {t('admin:users.details.tabs.paymentDocuments')}
                </TabsTrigger>
              ) : null}
              {showInstructorClasses ? (
                <TabsTrigger value={INSTRUCTOR_CLASSES_TAB}>
                  {t('admin:users.details.tabs.instructorClasses')}
                </TabsTrigger>
              ) : null}
              {showInstructorCsat ? (
                <TabsTrigger value={INSTRUCTOR_CSAT_TAB}>{t('admin:users.details.tabs.instructorCsat')}</TabsTrigger>
              ) : null}
              {canReadClassFeedback ? (
                <TabsTrigger value={STUDENT_CSAT_TAB}>{t('admin:users.details.tabs.studentCsat')}</TabsTrigger>
              ) : null}
              {showFamily ? <TabsTrigger value={FAMILY_TAB}>{t('admin:users.details.tabs.family')}</TabsTrigger> : null}
              {canManageRewards ? <TabsTrigger value={REWARDS_TAB}>{t('rewards:nav')}</TabsTrigger> : null}
            </TabsList>

            <TabsContent value={PROFILE_TAB}>
              {activeTab === PROFILE_TAB ? (
                <div className='grid grid-cols-1 gap-6'>
                  <UserDetails user={user} isLoading={isLoading} hasError={hasError} />
                  {canManageUserContext && userId ? <UserChannelsSection userId={userId} /> : null}
                  {userId ? <UserRolesManager userId={userId} onChanged={() => void reFetch()} /> : null}
                </div>
              ) : null}
            </TabsContent>

            {canManageUserContext ? (
              <TabsContent value={NOTES_TAB}>
                {activeTab === NOTES_TAB && userId ? <UserNotesTab userId={userId} /> : null}
              </TabsContent>
            ) : null}

            {canManageSubscriptions ? (
              <TabsContent value={SUBSCRIPTIONS_TAB}>
                {activeTab === SUBSCRIPTIONS_TAB && userId ? (
                  <UserSubscriptionsTab
                    userId={userId}
                    personName={user?.full_name?.split(' ')[0] ?? null}
                    onGoBookings={
                      canManageBookings ? () => setSearchParams({ tab: BOOKINGS_TAB }, { replace: true }) : undefined
                    }
                  />
                ) : null}
              </TabsContent>
            ) : null}

            {canManagePayments ? (
              <TabsContent value={PAYMENTS_TAB}>
                {activeTab === PAYMENTS_TAB && userId ? <AdminPaymentList userId={userId} /> : null}
              </TabsContent>
            ) : null}

            {canManageBookings ? (
              <TabsContent value={BOOKINGS_TAB}>
                {activeTab === BOOKINGS_TAB && userId ? <UserBookingsTab userId={userId} /> : null}
              </TabsContent>
            ) : null}

            {canManageEventos ? (
              <TabsContent value={TALLERES_TAB}>
                {activeTab === TALLERES_TAB && userId ? <UserEventsTab userId={userId} /> : null}
              </TabsContent>
            ) : null}

            {canReadBenefits ? (
              <TabsContent value={BENEFITS_TAB}>
                {activeTab === BENEFITS_TAB && userId ? <UserBenefitsTab userId={userId} /> : null}
              </TabsContent>
            ) : null}

            {canManageWallet ? (
              <TabsContent value={WALLET_TAB}>
                {activeTab === WALLET_TAB && userId ? <UserWalletTab userId={userId} /> : null}
              </TabsContent>
            ) : null}

            {canManagePayments ? (
              <TabsContent value={RECOVERIES_TAB}>
                {activeTab === RECOVERIES_TAB && userId ? <UserRecoveriesTab userId={userId} /> : null}
              </TabsContent>
            ) : null}

            {showPaymentDocuments ? (
              <TabsContent value={PAYMENT_DOCUMENTS_TAB}>
                {activeTab === PAYMENT_DOCUMENTS_TAB && userId ? (
                  <UserPaymentDocumentsTab
                    userId={userId}
                    canVoid={canVoidPaymentDocuments}
                    canProcess={canProcessPaymentDocuments}
                    canManagePayRate={canManagePayRate}
                  />
                ) : null}
              </TabsContent>
            ) : null}

            {showInstructorClasses ? (
              <TabsContent value={INSTRUCTOR_CLASSES_TAB}>
                {activeTab === INSTRUCTOR_CLASSES_TAB && userId ? <UserInstructorClassesTab userId={userId} /> : null}
              </TabsContent>
            ) : null}

            {showInstructorCsat && user?.instructor_profile?.id ? (
              <TabsContent value={INSTRUCTOR_CSAT_TAB}>
                {activeTab === INSTRUCTOR_CSAT_TAB ? (
                  <UserInstructorCsatTab instructorId={user.instructor_profile.id} />
                ) : null}
              </TabsContent>
            ) : null}

            {canReadClassFeedback ? (
              <TabsContent value={STUDENT_CSAT_TAB}>
                {activeTab === STUDENT_CSAT_TAB && userId ? <UserStudentCsatTab userId={userId} /> : null}
              </TabsContent>
            ) : null}

            {showFamily ? (
              <TabsContent value={FAMILY_TAB}>
                {activeTab === FAMILY_TAB && userId ? <UserFamilyTab userId={userId} /> : null}
              </TabsContent>
            ) : null}

            {canManageRewards ? (
              <TabsContent value={REWARDS_TAB}>
                {activeTab === REWARDS_TAB && userId ? <UserRewardsTab userId={userId} /> : null}
              </TabsContent>
            ) : null}
          </Tabs>
        )}
      </section>
    </AdminPageLayout>
  );
}

export const SecureAdminUserDetailsPage = SecurityGuard(UserDetailsPage, {
  featureFlags: [FEATURE_FLAG.areAdminPagesEnabled],
  orPermissions: AdminPermissions.users,
  requiresAuth: true,
  redirect: PageURLS.auth.login,
});
