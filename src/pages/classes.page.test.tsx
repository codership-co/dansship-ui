import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SecureClassesPage } from './classes.page';

import { DansshipAPI } from '@core/api';
import '@core/i18n';

const auth = vi.hoisted(() => ({ isAuthenticated: true, ready: true, user: { id: 'me' } as { id: string } | null }));
const holdCampaigns = vi.hoisted(() => vi.fn());
const calendar = vi.hoisted(() => ({ props: null as Record<string, unknown> | null }));

vi.mock('@contexts', () => ({
  FEATURE_FLAG: {},
  SecurityGuard: (component: unknown) => component,
  useAuth: () => auth,
  useHoldCampaigns: holdCampaigns,
  useStudentSession: () => ({ subscriptions: [], bookings: [], isTrialEligible: false, reFetch: vi.fn() }),
}));
vi.mock('@components/modules/classes/booking-calendar', () => ({
  BookingCalendar: (props: Record<string, unknown>) => {
    calendar.props = props;

    return <p>calendar</p>;
  },
}));

function LocationProbe() {
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string; search: string } } | null)?.from;

  return (
    <p data-testid='location'>{`${location.pathname}${location.search}|${from ? from.pathname + from.search : ''}`}</p>
  );
}

const LINK = '/classes?class=class-1&date=2026-12-30&for=minor-1';

const renderPage = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path='/classes' element={<SecureClassesPage />} />
        <Route path='/auth/login' element={<p>login</p>} />
      </Routes>
      <LocationProbe />
    </MemoryRouter>,
  );

describe('ClassesPage class link', () => {
  beforeEach(() => {
    auth.isAuthenticated = true;
    auth.user = { id: 'me' };
    calendar.props = null;
    vi.spyOn(DansshipAPI.schedules, 'getUpcomingWeek').mockResolvedValue({
      ok: true,
      data: { resolved_week_start: '2026-12-14', classes: [], focus_day: null, jumped: false },
    } as never);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('opens the class in its own week and then cleans the link, keeping the minor', async () => {
    renderPage(LINK);
    await screen.findByText('calendar');

    expect(calendar.props).toMatchObject({ week: '2026-12-28', initialClasses: null, reopenClassId: 'class-1' });
    expect(holdCampaigns).toHaveBeenLastCalledWith(true);

    act(() => (calendar.props?.onReopened as () => void)());

    expect(screen.getByTestId('location').textContent).toBe('/classes?for=minor-1|');
    expect(calendar.props?.reopenClassId).toBeNull();
    expect(holdCampaigns).toHaveBeenLastCalledWith(false);
  });

  it('asks to sign in first and keeps the link to come back', async () => {
    auth.isAuthenticated = false;
    auth.user = null;
    renderPage(LINK);

    await screen.findByText('login');
    expect(screen.getByTestId('location').textContent).toBe(`/auth/login|${LINK}`);
  });

  it('stays public without a class in the link', async () => {
    auth.isAuthenticated = false;
    auth.user = null;
    renderPage('/classes');
    await screen.findByText('calendar');

    expect(calendar.props).toMatchObject({ week: '2026-12-14', reopenClassId: null });
  });
});
