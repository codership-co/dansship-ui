import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { createMemoryRouter, Link, RouterProvider, useLocation, useNavigate } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EntryPopups } from './entry-popups';

import { CampaignHoldProvider, useHoldCampaigns } from '@contexts';
import { DansshipAPI, type GiftListItem, type NewRewardMedal } from '@core/api';
import '@core/i18n';
import { resetPageLifecycleForTests, startPageLifecycle } from '@core/page-lifecycle';

const session = vi.hoisted(() => ({ userId: 'me' as string | null, roles: ['student'] }));

vi.mock('@contexts', async () => ({
  ...(await vi.importActual<object>('../../contexts/campaign-hold.context')),
  useAuth: () => ({
    ready: true,
    isAuthenticated: Boolean(session.userId),
    user: session.userId
      ? { id: session.userId, name: 'Camila Ríos', roles: session.roles, onboardingCompleted: true }
      : null,
  }),
}));
vi.mock('@components/modules/campaigns/campaign-question-form', () => ({
  CampaignQuestionForm: ({ onDismiss }: { onDismiss: () => void }) => <button onClick={onDismiss}>survey</button>,
}));

const BUSY_SCREEN = '/eventos/clausura';
const ONE_GIFT = '¡Tienes un regalo por reclamar!';

const gift = (over: Partial<GiftListItem> = {}) =>
  ({
    id: 'g1',
    plan_name: 'Mix x16',
    card_code: 'CARD1',
    message: 'Feliz Navidad',
    is_anonymous: false,
    sender_display_name: 'Andrés',
    claim_deadline: '2027-03-15T17:00:00Z',
    can_claim: true,
    ...over,
  }) as GiftListItem;

const mockGifts = (...gifts: Array<GiftListItem>) =>
  vi.spyOn(DansshipAPI.gifts, 'listReceived').mockResolvedValue({ ok: true, data: gifts } as never);

const WON = '¡Ganaste una medalla!';

const medal = (over: Partial<NewRewardMedal> = {}): NewRewardMedal => ({
  award_id: 'a1',
  person_name: null,
  name: 'Constancia',
  metric: 'classes_attended',
  period: 'month',
  level: 'bronze',
  has_podium: true,
  shape: 'star',
  image_url: null,
  image_sizes: null,
  message: '¡Un paso a la vez también te lleva lejos!',
  points: 10,
  awarded_on: '2027-06-08',
  next_level: null,
  can_share: true,
  referral_code: null,
  ...over,
});

const mockMedals = (...medals: Array<NewRewardMedal>) => {
  vi.spyOn(DansshipAPI.rewards, 'getNewMedals').mockResolvedValue({ ok: true, data: medals } as never);

  return vi.spyOn(DansshipAPI.rewards, 'markMedalsSeen').mockResolvedValue({ ok: true } as never);
};

let resultLoaded: () => void;

function Screen() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [isBusy, setIsBusy] = useState(pathname === BUSY_SCREEN);
  useHoldCampaigns(isBusy);

  // As the checkouts do: the window closes and the result page loads.
  const pay = () => {
    setIsBusy(false);
    navigate('/payments/result');
  };

  return (
    <>
      <p data-testid='url'>{`${pathname}${search}`}</p>
      <Link to='/classes'>to classes</Link>
      <button onClick={() => setIsBusy(true)}>open checkout</button>
      <button onClick={() => setIsBusy(false)}>close checkout</button>
      <button onClick={pay}>pay</button>
    </>
  );
}

const layout = (
  <CampaignHoldProvider>
    <EntryPopups />
    <Screen />
  </CampaignHoldProvider>
);

const renderApp = (path = '/classes') =>
  render(
    <RouterProvider
      router={createMemoryRouter(
        [
          {
            element: layout,
            children: [
              {
                path: '/payments/result',
                loader: () =>
                  new Promise(resolve => {
                    resultLoaded = () => resolve(null);
                  }),
                element: null,
              },
              { path: '*', element: null },
            ],
          },
        ],
        { initialEntries: [path] },
      )}
    />,
  );

const settle = () =>
  act(async () => {
    await new Promise(resolve => {
      setTimeout(resolve, 400);
    });
  });
const url = () => screen.getByTestId('url').textContent;

describe('EntryPopups', () => {
  beforeEach(() => {
    session.userId = 'me';
    session.roles = ['student'];
    localStorage.clear();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    vi.spyOn(DansshipAPI.campaigns, 'getPending').mockResolvedValue({
      ok: true,
      data: { campaign: { id: 'campaign-1' } },
    } as never);
    vi.spyOn(DansshipAPI.campaigns, 'dismiss').mockResolvedValue({ ok: true } as never);
    mockMedals();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('names the sender and the deadline, not the plan nor the message', async () => {
    mockGifts(gift());
    renderApp();

    expect(await screen.findByText(ONE_GIFT)).toBeTruthy();
    expect(screen.getByText('Andrés te envió un regalo.')).toBeTruthy();
    expect(screen.getByText('Reclámalo antes del 15 de marzo de 2027.')).toBeTruthy();
    expect(screen.queryByText(/Mix x16|Feliz Navidad/)).toBeNull();
  });

  it.each([['admin'], ['instructor'], ['area_leader']])('shows up for the role %s on any screen', async role => {
    session.roles = [role];
    mockGifts(gift());
    renderApp('/admin/reports');

    expect(await screen.findByText(ONE_GIFT)).toBeTruthy();
  });

  it('opens the card of a single gift', async () => {
    mockGifts(gift());
    renderApp();
    fireEvent.click(await screen.findByText('Abrir mi regalo'));

    await waitFor(() => expect(url()).toBe('/gifts/claim?code=CARD1'));
    await waitFor(() => expect(screen.queryByText(ONE_GIFT)).toBeNull());
  });

  it('keeps an anonymous sender anonymous and skips a missing deadline', async () => {
    mockGifts(gift({ is_anonymous: true, sender_display_name: null, claim_deadline: null }));
    renderApp();

    expect(await screen.findByText('Alguien especial te envió un regalo.')).toBeTruthy();
    expect(screen.queryByText(/antes del/)).toBeNull();
  });

  it('groups several gifts with the first deadline and leads to Mis regalos', async () => {
    mockGifts(
      gift({ claim_deadline: '2027-03-17T17:00:00Z' }),
      gift({ id: 'g2' }),
      gift({ id: 'g3', can_claim: false }),
    );
    renderApp();

    expect(await screen.findByText('Tienes 2 regalos por reclamar')).toBeTruthy();
    expect(screen.getByText('Reclama el primero antes del 15 de marzo de 2027.')).toBeTruthy();
    fireEvent.click(screen.getByText('Ver mis regalos'));

    await waitFor(() => expect(url()).toBe('/profile/gifts'));
  });

  it('goes before the survey, which waits for another visit', async () => {
    mockGifts(gift());
    const { unmount } = renderApp();
    fireEvent.click(await screen.findByText('Más tarde'));
    await settle();

    expect(screen.queryByText(ONE_GIFT)).toBeNull();
    expect(screen.queryByText('survey')).toBeNull();

    unmount();
    renderApp();

    expect(await screen.findByText('survey')).toBeTruthy();
    expect(screen.queryByText(ONE_GIFT)).toBeNull();
    expect(DansshipAPI.gifts.listReceived).toHaveBeenCalledTimes(1);
  });

  it('shows again after signing out, until the gift is claimed', async () => {
    mockGifts(gift());
    const first = renderApp();
    fireEvent.click(await screen.findByText('Más tarde'));
    first.unmount();
    localStorage.clear();
    const second = renderApp();

    expect(await screen.findByText(ONE_GIFT)).toBeTruthy();

    second.unmount();
    localStorage.clear();
    mockGifts(gift({ can_claim: false }));
    renderApp();

    expect(await screen.findByText('survey')).toBeTruthy();
    expect(screen.queryByText(ONE_GIFT)).toBeNull();
  });

  it('does not mix people who share a device', async () => {
    mockGifts(gift());
    const { unmount } = renderApp();
    await screen.findByText(ONE_GIFT);
    unmount();
    session.userId = 'other';
    renderApp();

    expect(await screen.findByText(ONE_GIFT)).toBeTruthy();
  });

  it('shows again the next Bogotá day when the person comes back to an open app', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    // 11:30 p. m. of Dec 20 in Bogotá.
    vi.setSystemTime(new Date('2026-12-21T04:30:00Z'));
    startPageLifecycle();
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    const comeBack = async (now: string) => {
      visibility.mockReturnValue('hidden');
      document.dispatchEvent(new Event('visibilitychange'));
      vi.setSystemTime(new Date(now));
      visibility.mockReturnValue('visible');
      document.dispatchEvent(new Event('visibilitychange'));
      await act(() => vi.advanceTimersByTimeAsync(1_500));
    };
    mockGifts(gift());
    renderApp();
    fireEvent.click(await screen.findByText('Más tarde'));

    await comeBack('2026-12-21T04:50:00Z');
    expect(DansshipAPI.gifts.listReceived).toHaveBeenCalledTimes(1);

    await comeBack('2026-12-21T05:10:00Z');
    expect(await screen.findByText(ONE_GIFT)).toBeTruthy();
    resetPageLifecycleForTests();
  });

  it('waits while a class panel or a checkout is open', async () => {
    mockGifts(gift());
    renderApp(BUSY_SCREEN);
    await settle();

    expect(DansshipAPI.gifts.listReceived).toHaveBeenCalled();
    expect(screen.queryByText(ONE_GIFT)).toBeNull();

    fireEvent.click(screen.getByText('close checkout'));

    expect(await screen.findByText(ONE_GIFT)).toBeTruthy();
  });

  it('gives way to a checkout that opens later and comes back when it closes', async () => {
    mockGifts(gift());
    renderApp();
    await screen.findByText(ONE_GIFT);
    fireEvent.click(screen.getByText('open checkout'));

    await waitFor(() => expect(screen.queryByText(ONE_GIFT)).toBeNull());

    fireEvent.click(screen.getByText('close checkout'));

    expect(await screen.findByText(ONE_GIFT)).toBeTruthy();
  });

  it('does not slip in between a payment and its result', async () => {
    mockGifts(gift());
    renderApp(BUSY_SCREEN);
    await settle();
    fireEvent.click(screen.getByText('pay'));
    await settle();

    expect(screen.queryByText(ONE_GIFT)).toBeNull();

    await act(async () => resultLoaded());
    await settle();

    expect(url()).toBe('/payments/result');
    expect(screen.queryByText(ONE_GIFT)).toBeNull();
    expect(localStorage.getItem('gift_popup_shown')).toBeNull();
  });

  it.each(['Más tarde', 'Abrir mi regalo'])('stays closed with «%s» when it was left open overnight', async button => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-12-21T04:30:00Z'));
    mockGifts(gift());
    renderApp();
    await screen.findByText(ONE_GIFT);
    vi.setSystemTime(new Date('2026-12-21T13:00:00Z'));
    fireEvent.click(screen.getByText(button));
    await act(() => vi.advanceTimersByTimeAsync(500));

    expect(screen.queryByText(ONE_GIFT)).toBeNull();
  });

  it('asks again on leaving the gift screens, so a claimed gift is not offered', async () => {
    mockGifts(gift({ can_claim: false }));
    renderApp('/gifts/claim?code=CARD1');
    await settle();

    expect(DansshipAPI.gifts.listReceived).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('to classes'));

    await waitFor(() => expect(DansshipAPI.gifts.listReceived).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('survey')).toBeTruthy();
    expect(screen.queryByText(ONE_GIFT)).toBeNull();
  });

  it('stays quiet when the lookup fails and lets the survey through', async () => {
    vi.spyOn(DansshipAPI.gifts, 'listReceived').mockResolvedValue({ ok: false, error: new Error('down') } as never);
    renderApp();

    expect(await screen.findByText('survey')).toBeTruthy();
    expect(screen.queryByText(ONE_GIFT)).toBeNull();
  });

  it('celebrates each medal once, one after the other, before the survey', async () => {
    mockGifts();
    const markSeen = mockMedals(medal(), medal({ award_id: 'a2', person_name: 'Sara', can_share: false, points: 0 }));
    renderApp();

    expect(await screen.findByText(WON)).toBeTruthy();
    expect(screen.getByText('Bronce · Junio de 2027')).toBeTruthy();
    expect(screen.getByText('+10 puntos')).toBeTruthy();
    fireEvent.click(screen.getByText('Ver la siguiente (2 de 2)'));

    expect(await screen.findByText('¡Sara ganó una medalla!')).toBeTruthy();
    expect(screen.queryByText('Compartir')).toBeNull();
    expect(screen.queryByText(/\+\d+ punto/)).toBeNull();
    fireEvent.click(screen.getByText('Ver medallas'));

    await waitFor(() => expect(url()).toBe('/profile/rewards'));
    expect(markSeen.mock.calls).toEqual([[['a1']], [['a2']]]);
    await settle();
    expect(screen.queryByText('survey')).toBeNull();
  });

  it('marks every medal as seen when the celebration is closed', async () => {
    mockGifts();
    const markSeen = mockMedals(medal(), medal({ award_id: 'a2' }));
    renderApp();
    await screen.findByText(WON);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

    await waitFor(() => expect(markSeen).toHaveBeenCalledWith(['a1', 'a2']));
    expect(screen.queryByText(WON)).toBeNull();
  });

  it('leaves the medals for another visit when a gift is shown', async () => {
    mockGifts(gift());
    mockMedals(medal());
    renderApp();
    fireEvent.click(await screen.findByText('Más tarde'));
    await settle();

    expect(screen.queryByText(WON)).toBeNull();
  });

  it('asks nothing without a session', async () => {
    session.userId = null;
    mockGifts(gift());
    renderApp('/');
    await settle();

    expect(DansshipAPI.gifts.listReceived).not.toHaveBeenCalled();
    expect(DansshipAPI.rewards.getNewMedals).not.toHaveBeenCalled();
  });
});
