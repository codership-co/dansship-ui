import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CampaignOverlayHost } from './campaign-overlay-host';

import { CampaignHoldProvider, useHoldCampaigns } from '@contexts';
import { DansshipAPI } from '@core/api';
import '@core/i18n';

vi.mock('@contexts', async () => ({
  ...(await vi.importActual<object>('../../../contexts/campaign-hold.context')),
  useAuth: () => ({ ready: true, isAuthenticated: true, user: { id: 'me', onboardingCompleted: true } }),
}));
vi.mock('./campaign-question-form', () => ({ CampaignQuestionForm: () => <p>survey</p> }));

function ClassPanel({ isOpen }: { isOpen: boolean }) {
  useHoldCampaigns(isOpen);

  return null;
}

const app = (isPanelOpen: boolean) => (
  <MemoryRouter initialEntries={['/classes']}>
    <CampaignHoldProvider>
      <CampaignOverlayHost />
      <ClassPanel isOpen={isPanelOpen} />
    </CampaignHoldProvider>
  </MemoryRouter>
);

describe('CampaignOverlayHost', () => {
  beforeEach(() => {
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
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('shows the pending survey', async () => {
    render(app(false));

    expect(await screen.findByText('survey')).toBeTruthy();
  });

  it('waits while a class panel is open and shows up when it closes', async () => {
    const { rerender } = render(app(true));

    await waitFor(() => expect(DansshipAPI.campaigns.getPending).toHaveBeenCalled());
    await act(async () => {});
    expect(screen.queryByText('survey')).toBeNull();

    rerender(app(false));

    expect(await screen.findByText('survey')).toBeTruthy();
  });
});
