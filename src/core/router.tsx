import { wrapCreateBrowserRouterV7 } from '@sentry/react';
import { createBrowserRouter, redirect, type RouteObject, RouterProvider } from 'react-router';

import { loggingMiddleware } from './middleware';

import { RouterAuthLayout } from '@components/layouts/router-auth-layout';
import { RouterPageLayout } from '@components/layouts/router-page-layout';
import { RouterRootLayout } from '@components/layouts/router-root-layout';
import { PageURLS } from '@core/constants';
import {
  Error404Page,
  SecureHalloweenPage,
  TuEntradaPage,
  CuentaDeCobroPage,
  HomePage,
  LocationPage,
  PaymentsResultsLoader,
  SecureAdminAgendaConflictsPage,
  SecureAdminAgendaPage,
  SecureAdminAssistedPage,
  SecureAdminCampaignsPage,
  SecureAdminClassRosterPage,
  SecureAdminFiguresPage,
  SecureAdminInventoryPage,
  SecureAdminMerchPage,
  SecureAdminAppPage,
  SecureAdminRewardsPage,
  SecureAdminMerchPosPage,
  SecureAdminPayrollPage,
  SecureAdminPaymentsPage,
  SecureAdminReportsPage,
  SecureAdminScheduleBuilderPage,
  SecureAdminStudioRentalPage,
  SecureAdminEventosPage,
  SecureAdminEventoComboEditPage,
  SecureAdminEventoEditPage,
  SecureAdminEventoInscripcionPage,
  SecureAdminEventoCronogramaPage,
  SecureAdminEntradasPage,
  SecureAdminEntradaValidarPage,
  SecureAdminUserDetailsPage,
  SecureAdminUserEditPage,
  SecureAdminUserListPage,
  SecureBookingsPage,
  SecureInscripcionPage,
  SecureEntradaPage,
  SecureInscripcionEditarPage,
  SecureRecoverClassesPage,
  SecureClassesPage,
  SecureFigureCompletedPage,
  SecureFigureSavedPage,
  SecureFiguresDetailsPage,
  SecureFiguresPage,
  SecureChangePasswordPage,
  SecureForgotPasswordPage,
  SecureGiftClaimPage,
  SecureGiftsPage,
  SecureRewardsPage,
  SecureInstructorHomePage,
  SecureInstructorOnboardingPage,
  SecureFamilyPage,
  SecureInstructorStudentProfilePage,
  SecureLegalPage,
  SecureLoginPage,
  SecureOnboardingPage,
  SecurePaymentDocumentsPage,
  SecurePaymentsResultPage,
  SecurePlansPage,
  SecureProfilePage,
  SecureResetPasswordPage,
  SecureCreatePasswordPage,
  SecureCheckEmailPage,
  SecureSignupPage,
  SecureStudioRentalBrowsePage,
  SecureStudioRentalRequestsPage,
  SecureStudioRentalResultPage,
  SecureSubscriptionPage,
  SecureEventosPage,
  SecureEventoLandingPage,
  SecureEventoInscripcionPage,
  SecureEventoPagoInvitadoPage,
  SecureManagedEventsPage,
  SecureManagedEventDetailPage,
  SecureVerifyEmailPage,
  SecureWalletPage,
  StudioRentalResultLoader,
  UiPage,
} from '@pages';
import { RouteErrorPage } from '@pages/error/route-error.page';

const routes: Array<RouteObject> = [
  {
    path: '/',
    Component: RouterRootLayout,
    middleware: [loggingMiddleware],
    hydrateFallbackElement: <ChromeFallback />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        path: 'auth',
        Component: RouterAuthLayout,
        children: [
          { path: 'login', Component: SecureLoginPage },
          { path: 'signup', Component: SecureSignupPage },
          { path: 'verify-email', Component: SecureVerifyEmailPage },
          { path: 'forgot-password', Component: SecureForgotPasswordPage },
          { path: 'reset-password', Component: SecureResetPasswordPage },
          { path: 'create-password', Component: SecureCreatePasswordPage },
          { path: 'check-email', Component: SecureCheckEmailPage },
          { path: 'verify-instructor', Component: SecureInstructorOnboardingPage },
        ],
      },
      {
        Component: RouterAuthLayout,
        children: [
          {
            path: 'instructor-onboarding',
            loader: async ({ request }) => {
              const url = new URL(request.url);
              const searchParams = url.search;

              throw redirect(`${PageURLS.auth.verifyInstructor}${searchParams}`, {
                status: 302,
              });
            },
          },
        ],
      },
      { path: 'halloween', Component: SecureHalloweenPage },
      { path: 'tu-entrada/:token', Component: TuEntradaPage },
      { path: 'cuenta-de-cobro', Component: CuentaDeCobroPage },
      {
        Component: RouterPageLayout,
        children: [
          { index: true, Component: HomePage },
          { path: 'plans', Component: SecurePlansPage },
          { path: 'eventos', Component: SecureEventosPage },
          { path: 'eventos/managed', Component: SecureManagedEventsPage },
          { path: 'eventos/managed/:eventId', Component: SecureManagedEventDetailPage },
          { path: 'eventos/acceso/:token', Component: SecureEventoLandingPage },
          { path: 'eventos/pago-invitado', Component: SecureEventoPagoInvitadoPage },
          { path: 'eventos/:slug', Component: SecureEventoLandingPage },
          { path: 'eventos/:slug/inscripcion/:typeId', Component: SecureEventoInscripcionPage },
          {
            path: 'talleres',
            loader: ({ request }) => redirect(`${PageURLS.eventos}${new URL(request.url).search}`),
          },
          {
            path: 'talleres/managed',
            loader: ({ request }) => redirect(`${PageURLS.managedEvents}${new URL(request.url).search}`),
          },
          {
            path: 'talleres/managed/:eventId',
            loader: ({ params, request }) =>
              redirect(`${PageURLS.managedEvent(params.eventId ?? '')}${new URL(request.url).search}`),
          },
          {
            path: 'talleres/:slug',
            loader: ({ params, request }) =>
              redirect(`${PageURLS.eventoLanding(params.slug ?? '')}${new URL(request.url).search}`),
          },
          {
            path: 'workshops',
            loader: ({ request }) => redirect(`${PageURLS.eventos}${new URL(request.url).search}`),
          },
          {
            path: 'workshops/managed',
            loader: ({ request }) => redirect(`${PageURLS.managedEvents}${new URL(request.url).search}`),
          },
          {
            path: 'workshops/managed/:eventId',
            loader: ({ params, request }) =>
              redirect(`${PageURLS.managedEvent(params.eventId ?? '')}${new URL(request.url).search}`),
          },
          {
            path: 'workshops/:slug',
            loader: ({ params, request }) =>
              redirect(`${PageURLS.eventoLanding(params.slug ?? '')}${new URL(request.url).search}`),
          },
          { path: 'classes', Component: SecureClassesPage },
          { path: 'legal', Component: SecureLegalPage },
          { path: 'location', Component: LocationPage },
          { path: 'ui', Component: UiPage },

          { path: 'auth/onboarding', Component: SecureOnboardingPage },
          { path: 'auth/change-password', Component: SecureChangePasswordPage },

          { path: 'figures', Component: SecureFiguresPage },
          { path: 'figures/:id', Component: SecureFiguresDetailsPage },
          {
            path: 'instructor',
            children: [
              { index: true, Component: SecureInstructorHomePage },
              {
                path: 'classes/:classId/roster/:userId',
                Component: SecureInstructorStudentProfilePage,
              },
            ],
          },

          {
            path: 'profile',
            children: [
              { index: true, Component: SecureProfilePage },
              { path: 'subscription', Component: SecureSubscriptionPage },
              { path: 'bookings', Component: SecureBookingsPage },
              { path: 'bookings/recover', Component: SecureRecoverClassesPage },
              { path: 'bookings/inscripciones/:signupId', Component: SecureInscripcionPage },
              { path: 'bookings/inscripciones/:signupId/editar', Component: SecureInscripcionEditarPage },
              { path: 'bookings/entradas/:personId', Component: SecureEntradaPage },
              { path: 'family', Component: SecureFamilyPage },
              { path: 'wallet', Component: SecureWalletPage },
              { path: 'payment-documents', Component: SecurePaymentDocumentsPage },
              { path: 'gifts', Component: SecureGiftsPage },
              { path: 'rewards', Component: SecureRewardsPage },
            ],
          },

          {
            path: 'figure',
            children: [
              { path: 'completed', Component: SecureFigureCompletedPage },
              { path: 'saved', Component: SecureFigureSavedPage },
            ],
          },

          {
            path: 'payments/result',
            Component: SecurePaymentsResultPage,
            loader: PaymentsResultsLoader,
          },

          { path: 'gifts/claim', Component: SecureGiftClaimPage },

          {
            path: 'studio-rental',
            children: [
              { path: 'browse', Component: SecureStudioRentalBrowsePage },
              { path: 'requests', Component: SecureStudioRentalRequestsPage },
              {
                path: 'result',
                Component: SecureStudioRentalResultPage,
                loader: StudioRentalResultLoader,
              },
            ],
          },

          {
            path: 'admin',
            children: [
              { index: true, loader: () => redirect(PageURLS.admin.reports) },
              { path: 'agenda', Component: SecureAdminAgendaPage },
              { path: 'agenda/conflicts', Component: SecureAdminAgendaConflictsPage },
              { path: 'inventory', Component: SecureAdminInventoryPage },
              { path: 'payment-assignments', loader: () => redirect(PageURLS.admin.payrollAssignments) },
              { path: 'payroll', Component: SecureAdminPayrollPage },
              { path: 'schedule-builder', Component: SecureAdminScheduleBuilderPage },
              { path: 'reports', Component: SecureAdminReportsPage },
              { path: 'assisted', Component: SecureAdminAssistedPage },
              { path: 'bookings', loader: () => redirect(`${PageURLS.admin.assisted}?tab=class`) },
              { path: 'payments', Component: SecureAdminPaymentsPage },
              { path: 'merch', Component: SecureAdminMerchPage },
              { path: 'merch/pos', Component: SecureAdminMerchPosPage },
              { path: 'rewards', Component: SecureAdminRewardsPage },
              { path: 'app', Component: SecureAdminAppPage },
              { path: 'figures', Component: SecureAdminFiguresPage },
              { path: 'users', Component: SecureAdminUserListPage },
              { path: 'users/new', loader: () => redirect(`${PageURLS.admin.assisted}?tab=account&sub=create`) },
              { path: 'users/:userId/edit', Component: SecureAdminUserEditPage },
              {
                path: 'users/:userId/plan-purchase',
                loader: ({ params }) => redirect(PageURLS.admin.assistedFor(params.userId ?? '', 'plan')),
              },
              { path: 'users/:userId', Component: SecureAdminUserDetailsPage },
              { path: 'classes/:classId/roster', Component: SecureAdminClassRosterPage },
              { path: 'studio-rental', Component: SecureAdminStudioRentalPage },
              {
                path: 'door-code',
                loader: () => redirect(`${PageURLS.admin.inventory}?tab=doorCode`),
              },
              { path: 'campaigns', Component: SecureAdminCampaignsPage },
              { path: 'eventos', Component: SecureAdminEventosPage },
              { path: 'eventos/new', Component: SecureAdminEventoEditPage },
              { path: 'eventos/combos/new', Component: SecureAdminEventoComboEditPage },
              { path: 'eventos/combos/:comboId', Component: SecureAdminEventoComboEditPage },
              { path: 'eventos/:eventId', Component: SecureAdminEventoEditPage },
              { path: 'eventos/:eventId/inscripciones/:signupId', Component: SecureAdminEventoInscripcionPage },
              { path: 'eventos/:eventId/cronograma', Component: SecureAdminEventoCronogramaPage },
              { path: 'entradas', Component: SecureAdminEntradasPage },
              { path: 'entradas/:eventId', Component: SecureAdminEntradaValidarPage },
              {
                path: 'workshops',
                loader: ({ request }) => redirect(`${PageURLS.admin.eventos}${new URL(request.url).search}`),
              },
              {
                path: 'workshops/new',
                loader: ({ request }) => redirect(`${PageURLS.admin.eventoNew}${new URL(request.url).search}`),
              },
              {
                path: 'workshops/combos/new',
                loader: ({ request }) => redirect(`${PageURLS.admin.eventoComboNew}${new URL(request.url).search}`),
              },
              {
                path: 'workshops/combos/:comboId',
                loader: ({ params, request }) =>
                  redirect(`${PageURLS.admin.eventoComboEdit(params.comboId ?? '')}${new URL(request.url).search}`),
              },
              {
                path: 'workshops/:eventId',
                loader: ({ params, request }) =>
                  redirect(`${PageURLS.admin.eventoEdit(params.eventId ?? '')}${new URL(request.url).search}`),
              },
              {
                path: 'talleres',
                loader: ({ request }) => redirect(`${PageURLS.admin.eventos}${new URL(request.url).search}`),
              },
              {
                path: 'talleres/new',
                loader: ({ request }) => redirect(`${PageURLS.admin.eventoNew}${new URL(request.url).search}`),
              },
              {
                path: 'talleres/combos/new',
                loader: ({ request }) => redirect(`${PageURLS.admin.eventoComboNew}${new URL(request.url).search}`),
              },
              {
                path: 'talleres/combos/:comboId',
                loader: ({ params, request }) =>
                  redirect(`${PageURLS.admin.eventoComboEdit(params.comboId ?? '')}${new URL(request.url).search}`),
              },
              {
                path: 'talleres/:eventId',
                loader: ({ params, request }) =>
                  redirect(`${PageURLS.admin.eventoEdit(params.eventId ?? '')}${new URL(request.url).search}`),
              },
            ],
          },

          { path: '*', Component: Error404Page },
        ],
      },
    ],
  },
];

function ChromeFallback() {
  return <div className='min-h-dvh bg-background' />;
}

const sentryCreateBrowserRouter = wrapCreateBrowserRouterV7(createBrowserRouter);
const myRouter = sentryCreateBrowserRouter(routes);

export const Router = () => {
  return <RouterProvider router={myRouter} useTransitions />;
};
