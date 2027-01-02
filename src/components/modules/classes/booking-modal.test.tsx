import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BookingModal } from './booking-modal';

import '@core/i18n';

import type { ActiveSubscription, PublishedClass } from '@core/api';

const bookClass = vi.fn();
const bookingState = { isBookingClass: false };
const authState = { requireOnboarding: false, isAuthenticated: true };
// The API's answer for the class (GET /bookings/eligibility).
const eligibilityState: {
  status: string;
  date: string | null;
  takes_seat?: boolean;
} = { status: 'bookable', date: null };
const getClassEligibility = vi.fn(async () => ({
  ok: true,
  data: { ...eligibilityState },
}));

const DAY = 24 * 60 * 60 * 1000;
const dateKey = (offsetDays: number) => new Date(Date.now() + offsetDays * DAY).toISOString().slice(0, 10);

const plan = {
  id: 'sub-1',
  plan_id: 'plan-1',
  status: 'active',
  plan_name_snapshot: 'Mensual',
  class_count_snapshot: 8,
  price_snapshot: 0,
  expiration_policy_snapshot: '',
  remaining_classes: 5,
  bonus_classes_remaining: 0,
  bonus_expires_at: null,
  start_date: dateKey(-1),
  expiration_date: dateKey(30),
  original_price: 0,
  final_price: 0,
} as unknown as ActiveSubscription;

vi.mock('@contexts', () => ({
  useAuth: () => ({
    isAuthenticated: authState.isAuthenticated,
    user: authState.isAuthenticated ? { id: 'guardian', email: 'ana@correo.com' } : null,
    requireOnboarding: authState.requireOnboarding,
  }),
  useStudentSession: () => ({
    bookings: [],
    subscriptions: [plan],
    isTrialEligible: false,
    isLoadingSubscriptions: false,
  }),
}));

vi.mock('@hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('@hooks')>()),
  useMyBookings: () => ({
    bookClass,
    cancelClass: vi.fn(),
    isBookingClass: bookingState.isBookingClass,
    isCancelingClass: false,
  }),
}));

vi.mock('@core/api', async importOriginal => {
  const actual = await importOriginal<typeof import('@core/api')>();

  return {
    ...actual,
    DansshipAPI: {
      ...actual.DansshipAPI,
      family: {
        ...actual.DansshipAPI.family,
        getBookingPayer: vi.fn(async () => ({
          ok: true,
          data: {
            trial_eligible: false,
            subscriptions: [
              {
                id: 'sub-1',
                status: 'active',
                plan_name: 'Mensual',
                remaining_classes: 5,
                bonus_classes_remaining: 0,
                bonus_expires_at: null,
                start_date: dateKey(-1),
                expiration_date: dateKey(30),
              },
            ],
          },
        })),
      },
      bookings: {
        ...actual.DansshipAPI.bookings,
        getMyBookings: vi.fn(async () => ({ ok: true, data: { items: [], total: 0 } })),
        getClassEligibility: (...args: Array<unknown>) => getClassEligibility(...(args as [])),
      },
    },
  };
});

const start = new Date(Date.now() + 3 * DAY);
const twoForOneClass = {
  id: 'class-1',
  start_time: start.toISOString(),
  end_time: new Date(start.getTime() + 60 * 60 * 1000).toISOString(),
  capacity: 12,
  enrolled_count: 2,
  is_cancelled: false,
  two_for_one_eligible: true,
  user_booking_status: null,
  class_definition: { name: 'Pole Flow' },
  instructor: null,
  room: null,
} as unknown as PublishedClass;

const family = [
  { id: 'guardian', label: 'Yo' },
  { id: 'minor-1', label: 'Sofía · 9' },
  { id: 'minor-2', label: 'Mateo · 6' },
];

const renderModal = (attendeeUserId: string, attendeeOptions = family) =>
  render(
    <MemoryRouter>
      <BookingModal
        isOpen
        onClose={vi.fn()}
        selectedClass={twoForOneClass}
        attendeeUserId={attendeeUserId}
        attendeeName={attendeeOptions.find(option => option.id === attendeeUserId)?.label ?? null}
        attendeeOptions={attendeeOptions}
      />
    </MemoryRouter>,
  );

const pickFamilyCompanion = async (label: string) => {
  fireEvent.click(await screen.findByRole('button', { name: 'Mi familia' }));
  fireEvent.click(screen.getByRole('combobox', { name: /Acompañante de tu familia/ }));
  fireEvent.click(await screen.findByRole('option', { name: label }));
};

describe('BookingModal 2x1 companion', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = () => undefined;
    Element.prototype.hasPointerCapture = () => false;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    bookClass.mockReset();
    getClassEligibility.mockClear();
    eligibilityState.status = 'bookable';
    eligibilityState.date = null;
    bookingState.isBookingClass = false;
    authState.requireOnboarding = false;
    bookClass.mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('lets a guardian bring one of their minors from the family', async () => {
    renderModal('guardian');

    await pickFamilyCompanion('Sofía · 9');
    fireEvent.click(screen.getByRole('button', { name: /Reservar/ }));

    await waitFor(() => expect(bookClass).toHaveBeenCalled());
    expect(bookClass).toHaveBeenCalledWith(
      expect.objectContaining({
        scheduled_class_id: 'class-1',
        companion_user_id: 'minor-1',
        companion_email: undefined,
      }),
    );
  });

  it('offers the guardian and the other minors, never the attendee', async () => {
    renderModal('minor-1');

    fireEvent.click(await screen.findByRole('button', { name: 'Mi familia' }));
    fireEvent.click(screen.getByRole('combobox', { name: /Acompañante de tu familia/ }));

    expect(await screen.findByRole('option', { name: 'Yo' })).toBeTruthy();
    expect(screen.getByRole('option', { name: 'Mateo · 6' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'Sofía · 9' })).toBeNull();
  });

  it('lets a minor booking bring a companion by email, including the guardian', async () => {
    renderModal('minor-1');

    const email = await screen.findByLabelText(/Correo de tu acompañante/);
    fireEvent.change(email, { target: { value: 'ana@correo.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Reservar/ }));

    await waitFor(() => expect(bookClass).toHaveBeenCalled());
    expect(bookClass).toHaveBeenCalledWith(
      expect.objectContaining({
        attendee_user_id: 'minor-1',
        companion_email: 'ana@correo.com',
        companion_user_id: undefined,
      }),
    );
  });

  it('keeps the self-reference check when booking for oneself', async () => {
    renderModal('guardian');

    const email = await screen.findByLabelText(/Correo de tu acompañante/);
    fireEvent.change(email, { target: { value: 'Ana@correo.com' } });
    fireEvent.click(screen.getByRole('button', { name: /Reservar/ }));

    expect(await screen.findByText(/No puedes nombrarte a ti misma/)).toBeTruthy();
    expect(bookClass).not.toHaveBeenCalled();
  });

  it('shows only the email field without minors in care', async () => {
    render(
      <MemoryRouter>
        <BookingModal isOpen onClose={vi.fn()} selectedClass={twoForOneClass} />
      </MemoryRouter>,
    );

    expect(await screen.findByLabelText(/Correo de tu acompañante/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Mi familia' })).toBeNull();
  });

  it('does not drop a typed email when the family list is left empty', async () => {
    renderModal('guardian');

    fireEvent.change(await screen.findByLabelText(/Correo de tu acompañante/), {
      target: { value: 'amiga@correo.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Mi familia' }));
    fireEvent.click(screen.getByRole('button', { name: /Reservar/ }));

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText(/Elige a quién de tu familia traes/)).toBeTruthy();
    expect(bookClass).not.toHaveBeenCalled();
  });

  it('clears an old companion error when the source changes', async () => {
    renderModal('guardian');

    fireEvent.change(await screen.findByLabelText(/Correo de tu acompañante/), {
      target: { value: 'ana@correo.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Reservar/ }));
    expect(await screen.findByText(/No puedes nombrarte a ti misma/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Mi familia' }));
    fireEvent.click(screen.getByRole('button', { name: 'Correo' }));

    expect(screen.queryByText(/No puedes nombrarte a ti misma/)).toBeNull();
  });

  it('locks the companion choice while the booking is being sent', async () => {
    bookingState.isBookingClass = true;
    renderModal('guardian');

    expect(((await screen.findByRole('button', { name: 'Mi familia' })) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Correo' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows the public name from the API and not the legal name', async () => {
    render(
      <MemoryRouter>
        <BookingModal
          isOpen
          onClose={vi.fn()}
          selectedClass={
            {
              ...twoForOneClass,
              instructor: {
                id: 'instructor-1',
                full_name: 'Ana María López',
                public_name: 'Ana',
              },
            } as PublishedClass
          }
          attendeeUserId='guardian'
          attendeeName='Yo'
          attendeeOptions={family}
        />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Ana')).toBeTruthy();
    expect(screen.queryByText('Ana María López')).toBeNull();
  });

  it('sends a person with a pending profile to complete it before booking', async () => {
    authState.requireOnboarding = true;
    render(
      <MemoryRouter initialEntries={['/classes']}>
        <Routes>
          <Route
            path='/classes'
            element={
              <BookingModal
                isOpen
                onClose={vi.fn()}
                selectedClass={twoForOneClass}
                attendeeUserId='guardian'
                attendeeName='Yo'
                attendeeOptions={family}
              />
            }
          />
          <Route path='/auth/onboarding' element={<p>Completa tu perfil</p>} />
        </Routes>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Reservar/ }));

    expect(await screen.findByText('Completa tu perfil')).toBeInTheDocument();
    expect(bookClass).not.toHaveBeenCalled();
  });
});

describe('BookingModal plan notice from the API', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    getClassEligibility.mockClear();
    authState.requireOnboarding = false;
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    eligibilityState.status = 'bookable';
    eligibilityState.date = null;
  });

  it('asks the API for the attendee and hides «Reservar» while the plan is frozen', async () => {
    eligibilityState.status = 'frozen';
    eligibilityState.date = '2026-12-22T05:00:00Z';
    renderModal('minor-1');

    expect(
      await screen.findByText(
        'Tu plan está congelado. Vuelves el martes 22 de diciembre; si quieres, puedes volver antes.',
      ),
    ).toBeTruthy();
    expect(getClassEligibility).toHaveBeenCalledWith('class-1', 'minor-1');
    expect(screen.getByRole('button', { name: 'Ver mi plan' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Reservar/ })).toBeNull();
  });

  it('says a scheduled freeze covers the class day', async () => {
    eligibilityState.status = 'freeze_scheduled';
    eligibilityState.date = '2026-12-22T05:00:00Z';
    renderModal('guardian');

    expect(
      await screen.findByText(
        'Tu plan estará congelado ese día. Si quieres reservar, cambia o cancela el congelamiento.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Reservar/ })).toBeNull();
  });

  it('offers other plans when the plan expires before the class', async () => {
    eligibilityState.status = 'expires_before';
    eligibilityState.date = '2026-12-21T04:59:59Z';
    renderModal('guardian');

    expect(await screen.findByText('Tu plan vence el domingo 20 de diciembre, antes de esta clase.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ver planes' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Reservar/ })).toBeNull();
  });

  it('shows no button when the plan does not include the class', async () => {
    eligibilityState.status = 'not_covered';
    renderModal('guardian');

    expect(await screen.findByText('Tu plan no incluye este tipo de clase.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Reservar|Ver planes|Comprar/ })).toBeNull();
  });
});

describe('BookingModal seat alert', () => {
  const seatAlerts = {
    isActive: vi.fn(),
    activate: vi.fn(),
    remove: vi.fn(),
    reload: vi.fn(),
    isUpdating: false,
  };
  const onClassOutdated = vi.fn();
  const fullClass = {
    ...twoForOneClass,
    two_for_one_eligible: false,
    enrolled_count: 12,
    seat_alert_available: true,
  } as PublishedClass;

  function LoginProbe() {
    const location = useLocation();
    const from = (location.state as { from?: { pathname: string; search: string } } | null)?.from;

    return <p>{`login ${from?.pathname}${from?.search}`}</p>;
  }

  const renderSeatAlert = (
    selectedClass: PublishedClass = fullClass,
    attendeeUserId = 'guardian',
    attendeeOptions: Array<{ id: string; label: string; name?: string }> = [],
  ) =>
    render(
      <MemoryRouter initialEntries={['/classes']}>
        <Routes>
          <Route
            path='/classes'
            element={
              <BookingModal
                isOpen
                onClose={vi.fn()}
                selectedClass={selectedClass}
                attendeeUserId={attendeeUserId}
                attendeeOptions={attendeeOptions}
                seatAlerts={seatAlerts}
                onClassOutdated={onClassOutdated}
              />
            }
          />
          <Route path='/auth/login' element={<LoginProbe />} />
          <Route path='/auth/onboarding' element={<p>onboarding</p>} />
        </Routes>
      </MemoryRouter>,
    );

  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    Object.values(seatAlerts).forEach(value => typeof value === 'function' && value.mockReset());
    seatAlerts.isActive.mockReturnValue(false);
    seatAlerts.activate.mockResolvedValue({ ok: true });
    seatAlerts.remove.mockResolvedValue(true);
    onClassOutdated.mockReset();
    bookClass.mockReset();
    authState.requireOnboarding = false;
    authState.isAuthenticated = true;
  });

  afterEach(() => {
    authState.isAuthenticated = true;
    authState.requireOnboarding = false;
    cleanup();
    vi.unstubAllGlobals();
    eligibilityState.status = 'bookable';
    eligibilityState.date = null;
    delete eligibilityState.takes_seat;
  });

  it('lets someone whose plan takes no seat book a full class', async () => {
    eligibilityState.takes_seat = false;
    renderSeatAlert();

    expect(await screen.findByRole('button', { name: /Reservar/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Notificarme' })).toBeNull();
    expect(screen.getByText('Lleno')).toBeTruthy();
  });

  it('activates the alert of a full class', async () => {
    renderSeatAlert();

    expect(await screen.findByText('Te escribimos a tu correo apenas se libere un cupo.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Reservar Clase' })).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Notificarme' }));

    await waitFor(() => expect(seatAlerts.activate).toHaveBeenCalledWith('class-1', 'guardian'));
    expect(onClassOutdated).not.toHaveBeenCalled();
  });

  it('reloads the class when it changed meanwhile', async () => {
    seatAlerts.activate.mockResolvedValue({ ok: false, isClassOutdated: true });
    renderSeatAlert();
    fireEvent.click(await screen.findByRole('button', { name: 'Notificarme' }));

    await waitFor(() => expect(onClassOutdated).toHaveBeenCalled());
  });

  it('shows the active alert and removes it', async () => {
    seatAlerts.isActive.mockReturnValue(true);
    renderSeatAlert();

    expect(screen.getByText(/^Aviso activo\. Te escribimos a tu correo cada vez/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Quitar aviso' }));

    await waitFor(() => expect(seatAlerts.remove).toHaveBeenCalledWith('class-1', 'guardian'));
  });

  it('with a seat open, lets the person book or remove the alert', async () => {
    seatAlerts.isActive.mockReturnValue(true);
    renderSeatAlert({ ...fullClass, enrolled_count: 11, seat_alert_available: false });

    expect(screen.getByText(/^¡Hay cupo!/)).toBeTruthy();
    expect(await screen.findByRole('button', { name: /Reservar/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Quitar aviso' })).toBeTruthy();
  });

  it('names the minor the alert is for', async () => {
    renderSeatAlert(fullClass, 'minor-1', [
      { id: 'guardian', label: 'Yo' },
      { id: 'minor-1', label: 'Sofía Herrera · 9', name: 'Sofía Herrera' },
    ]);

    expect(
      await screen.findByText('Te escribimos a tu correo apenas se libere un cupo para Sofía Herrera.'),
    ).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Notificarme' }));

    await waitFor(() => expect(seatAlerts.activate).toHaveBeenCalledWith('class-1', 'minor-1'));
  });

  it('asks to sign in and comes back to the class', async () => {
    authState.isAuthenticated = false;
    renderSeatAlert();
    fireEvent.click(await screen.findByRole('button', { name: 'Notificarme' }));

    expect(await screen.findByText(/^login \/classes\?class=class-1&date=\d{4}-\d{2}-\d{2}$/)).toBeTruthy();
    expect(seatAlerts.activate).not.toHaveBeenCalled();
  });

  const openClass = { ...fullClass, enrolled_count: 2 } as PublishedClass;

  it('lets a visitor press book and sends them to sign in', async () => {
    authState.isAuthenticated = false;
    renderSeatAlert(openClass);

    expect(screen.queryByText(/suscripción activa/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Comprar un plan' })).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Reservar Clase' }));

    expect(await screen.findByText(/^login \/classes\?class=class-1&date=\d{4}-\d{2}-\d{2}$/)).toBeTruthy();
    expect(bookClass).not.toHaveBeenCalled();
  });

  it('does not offer a visitor to book or buy a full class', () => {
    authState.isAuthenticated = false;
    renderSeatAlert();

    expect(screen.queryByRole('button', { name: /Reservar|Comprar/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Notificarme' })).toBeTruthy();
  });

  it('asks for the pending profile first', async () => {
    authState.requireOnboarding = true;
    renderSeatAlert();
    fireEvent.click(await screen.findByRole('button', { name: 'Notificarme' }));

    expect(await screen.findByText('onboarding')).toBeTruthy();
    expect(seatAlerts.activate).not.toHaveBeenCalled();
  });

  it.each([
    ['there is no time left', { seat_alert_available: false }],
    ['the person already booked it', { user_booking_status: 'active' as const }],
    ['the class is cancelled', { is_cancelled: true }],
  ])('does not offer it when %s', async (_, overrides) => {
    renderSeatAlert({ ...fullClass, ...overrides });
    await waitFor(() => expect(screen.queryByText('Cargando...')).toBeNull());

    expect(screen.queryByRole('button', { name: 'Notificarme' })).toBeNull();
  });

  it.each([
    ['frozen', 'Ver mi plan'],
    ['freeze_scheduled', 'Ver mi plan'],
    ['no_classes', 'Ver planes'],
  ])('can be asked without a plan that pays for the class (%s)', async (status, planAction) => {
    eligibilityState.status = status;
    renderSeatAlert();

    expect(await screen.findByRole('button', { name: planAction })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Notificarme' }));

    await waitFor(() => expect(seatAlerts.activate).toHaveBeenCalledWith('class-1', 'guardian'));
  });

  it('reloads the class when someone else took the seat', async () => {
    bookClass.mockResolvedValue({ ok: false, errorCode: 'BOOKING_CLASS_FULL' });
    renderSeatAlert({ ...fullClass, enrolled_count: 11, seat_alert_available: false });
    fireEvent.click(await screen.findByRole('button', { name: /Reservar/ }));

    await waitFor(() => expect(onClassOutdated).toHaveBeenCalled());
  });
});
