import { AccountDeletionAdminAPI } from './account-deletion/account-deletion.admin.api';
import { AccountDeletionAPI } from './account-deletion/account-deletion.api';
import { AppVersionsAdminAPI } from './app-versions/app-versions.admin.api';
import { AssistedAdminAPI } from './assisted/assisted.admin.api';
import { AuthAPI } from './auth/auth.api';
import { BenefitsAdminAPI } from './benefits/benefits.admin.api';
import { BillingAdminAPI } from './billing/billing.admin.api';
import { BookingsAdminAPI } from './bookings/bookings.admin.api';
import { BookingsAPI } from './bookings/bookings.api';
import { CampaignsAdminAPI } from './campaigns/campaigns.admin.api';
import { CampaignsAPI } from './campaigns/campaigns.api';
import { ClassFeedbackAdminAPI, ClassFeedbackAPI } from './class-feedback/class-feedback.api';
import { ClassLevelsAPI } from './class-levels/class-levels.api';
import { ClassRecoveryAdminAPI } from './class-recovery/class-recovery.admin.api';
import { ClassRecoveryAPI } from './class-recovery/class-recovery.api';
import { abortInFlight, DansshipHttpClient } from './dansship-http-client';
import { getResponseError, logger } from './dansship.error';
import { DoorCodeAdminAPI } from './door-code/door-code.admin.api';
import { ElectronicInvoicesAdminAPI } from './electronic-invoices/electronic-invoices.admin.api';
import { EntryAPI } from './eventos/entry.api';
import { EventosAdminAPI } from './eventos/eventos.admin.api';
import { EventosAPI } from './eventos/eventos.api';
import { GuestCheckoutAPI } from './eventos/guest-checkout.api';
import { ParticipationAdminAPI } from './eventos/participation.admin.api';
import { ParticipationAPI } from './eventos/participation.api';
import { FamilyAPI } from './family/family.api';
import { FiguresAdminAPI } from './figures/figures.admin.api';
import { FiguresAPI } from './figures/figures.api';
import { ExpenseCuentasAPI } from './finance/expense-cuentas.api';
import { ExpensesAdminAPI } from './finance/expenses.admin.api';
import { FinanceAdminAPI } from './finance/finance.admin.api';
import { GiftsAPI } from './gifts/gifts.api';
import { GoalsAPI } from './goals/goals.api';
import { HalloweenAdminAPI } from './halloween/halloween.admin.api';
import { InstructorConfirmationAdminAPI } from './instructor-confirmation/instructor-confirmation.admin.api';
import { InstructorPaymentsAdminAPI, InstructorPaymentsAPI } from './instructor-payments/instructor-payments.api';
import { InstructorsAdminAPI } from './instructors/instructors.admin.api';
import { InstructorsAPI } from './instructors/instructors.api';
import { InventoryAdminApi } from './inventory/inventory.admin.api';
import { MerchAdminApi } from './merch/merch.admin.api';
import { NotificationsAdminApi } from './notifications/notifications.admin.api';
import { NotificationsAPI } from './notifications/notifications.api';
import { OnboardingAPI } from './onboarding/onboarding.api';
import { PaymentsAdminAPI } from './payments/payments.admin.api';
import { PaymentsAPI } from './payments/payments.api';
import { RbacAdminAPI } from './rbac/rbac.admin.api';
import { ReportsAdminAPI } from './reports/reports.admin.api';
import { RewardsAdminAPI } from './rewards/rewards.admin.api';
import { RewardsAPI } from './rewards/rewards.api';
import { ScheduleTemplatesAdminAPI } from './schedules/schedule-templates.admin.api';
import { SchedulesAdminAPI } from './schedules/schedules.admin.api';
import { SchedulesAPI } from './schedules/schedules.api';
import { StudioRentalAdminAPI } from './studio-rental/studio-rental.admin.api';
import { StudioRentalAPI } from './studio-rental/studio-rental.api';
import { SubscriptionsAdminAPI } from './subscriptions/subscriptions.admin.api';
import { SubscriptionsAPI } from './subscriptions/subscriptions.api';
import { UserContextAdminAPI } from './user-context/user-context.admin.api';
import { UsersAdminAPI } from './users/users.admin.api';
import { WalletsAdminAPI, WalletsAPI } from './wallets/wallets.api';

import { resumeAbortCutoff, subscribePageLifecycle } from '@core/page-lifecycle';

export class DansshipAPI {
  static readonly httpClient = new DansshipHttpClient({
    apiName: 'DANSSHIP',
    baseURL: `${import.meta.env.VITE_DANSSHIP_API_URL}`,
    mode: 'cors',
    cache: 'no-cache',
    logger,
    getResponseError,
    credentials: 'include',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
    },
  });

  static assistedAdmin = new AssistedAdminAPI(this.httpClient);
  static auth = new AuthAPI(this.httpClient);
  static benefitsAdmin = new BenefitsAdminAPI(this.httpClient);
  static billingAdmin = new BillingAdminAPI(this.httpClient);
  static bookings = new BookingsAPI(this.httpClient);
  static bookingsAdmin = new BookingsAdminAPI(this.httpClient);
  static campaigns = new CampaignsAPI(this.httpClient);
  static campaignsAdmin = new CampaignsAdminAPI(this.httpClient);
  static classFeedback = new ClassFeedbackAPI(this.httpClient);
  static classFeedbackAdmin = new ClassFeedbackAdminAPI(this.httpClient);
  static classLevels = new ClassLevelsAPI(this.httpClient);
  static classRecovery = new ClassRecoveryAPI(this.httpClient);
  static classRecoveryAdmin = new ClassRecoveryAdminAPI(this.httpClient);
  static electronicInvoicesAdmin = new ElectronicInvoicesAdminAPI(this.httpClient);
  static financeAdmin = new FinanceAdminAPI(this.httpClient);
  static expenseCuentas = new ExpenseCuentasAPI(this.httpClient);
  static expensesAdmin = new ExpensesAdminAPI(this.httpClient);
  static family = new FamilyAPI(this.httpClient);
  static figures = new FiguresAPI(this.httpClient);
  static figuresAdmin = new FiguresAdminAPI(this.httpClient);
  static gifts = new GiftsAPI(this.httpClient);
  static halloweenAdmin = new HalloweenAdminAPI(this.httpClient);
  static instructorPayments = new InstructorPaymentsAPI(this.httpClient);
  static instructorPaymentsAdmin = new InstructorPaymentsAdminAPI(this.httpClient);
  static instructors = new InstructorsAPI(this.httpClient);
  static instructorsAdmin = new InstructorsAdminAPI(this.httpClient);
  static instructorConfirmationAdmin = new InstructorConfirmationAdminAPI(this.httpClient);
  static inventoryAdmin = new InventoryAdminApi(this.httpClient);
  static merchAdmin = new MerchAdminApi(this.httpClient);
  static notifications = new NotificationsAPI(this.httpClient);
  static notificationsAdmin = new NotificationsAdminApi(this.httpClient);
  static onboarding = new OnboardingAPI(this.httpClient);
  static payments = new PaymentsAPI(this.httpClient);
  static paymentsAdmin = new PaymentsAdminAPI(this.httpClient);
  static reportsAdmin = new ReportsAdminAPI(this.httpClient);
  static goals = new GoalsAPI(this.httpClient);
  static accountDeletion = new AccountDeletionAPI(this.httpClient);
  static accountDeletionAdmin = new AccountDeletionAdminAPI(this.httpClient);
  static rewards = new RewardsAPI(this.httpClient);
  static rewardsAdmin = new RewardsAdminAPI(this.httpClient);
  static appVersionsAdmin = new AppVersionsAdminAPI(this.httpClient);
  static schedules = new SchedulesAPI(this.httpClient);
  static scheduleTemplatesAdmin = new ScheduleTemplatesAdminAPI(this.httpClient);
  static schedulesAdmin = new SchedulesAdminAPI(this.httpClient);
  static studioRental = new StudioRentalAPI(this.httpClient);
  static studioRentalAdmin = new StudioRentalAdminAPI(this.httpClient);
  static subscriptions = new SubscriptionsAPI(this.httpClient);
  static subscriptionsAdmin = new SubscriptionsAdminAPI(this.httpClient);
  static eventos = new EventosAPI(this.httpClient);
  static eventosAdmin = new EventosAdminAPI(this.httpClient);
  static guestCheckout = new GuestCheckoutAPI(this.httpClient);
  static participation = new ParticipationAPI(this.httpClient);
  static participationAdmin = new ParticipationAdminAPI(this.httpClient);
  static entry = new EntryAPI(this.httpClient);
  static usersAdmin = new UsersAdminAPI(this.httpClient);
  static userContextAdmin = new UserContextAdminAPI(this.httpClient);
  static rbacAdmin = new RbacAdminAPI(this.httpClient);
  static wallets = new WalletsAPI(this.httpClient);
  static walletsAdmin = new WalletsAdminAPI(this.httpClient);
  static doorCodeAdmin = new DoorCodeAdminAPI(this.httpClient);

  static {
    subscribePageLifecycle(event => {
      if (event.type === 'suspend') {
        abortInFlight();

        return;
      }

      const cutoff = resumeAbortCutoff(event);

      if (cutoff !== null) {
        abortInFlight({ startedBefore: cutoff });
      }
    });
  }
}
