import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SignedOutSignupRedirect } from './evento-inscripcion.page';

import { landingType } from '@components/modules/event-participation/participation.fixtures';
import { DansshipAPI, type EventLanding, type LandingParticipantType } from '@core/api';
import { PageURLS } from '@core/constants';
import '@core/i18n';

function landingWith(types: Array<LandingParticipantType>) {
  return {
    ok: true as const,
    data: {
      kind: 'event',
      slug: 'clausura',
      name: 'Clausura',
      price_rows: [],
      components: [],
      participation: { remaining: 10, capacity: 10, terms: null, types },
    } as unknown as EventLanding,
    status: 200,
    error: null,
  };
}

function Landed() {
  const location = useLocation();

  return <p>landing:{JSON.stringify(location.state)}</p>;
}

function Login() {
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname;

  return <p>login:{from}</p>;
}

function renderDirectLink(typeId: string) {
  return render(
    <MemoryRouter initialEntries={[PageURLS.eventoSignupForm('clausura', typeId)]}>
      <Routes>
        <Route path='/eventos/:slug/inscripcion/:typeId' element={<SignedOutSignupRedirect />} />
        <Route path='/eventos/:slug' element={<Landed />} />
        <Route path={PageURLS.auth.login} element={<Login />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('SignedOutSignupRedirect', () => {
  beforeEach(() => {
    vi.spyOn(DansshipAPI.eventos, 'getBySlug');
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('sends a simple registration type to the event page to open the registration there', async () => {
    vi.mocked(DansshipAPI.eventos.getBySlug).mockResolvedValue(
      landingWith([landingType({ id: 'guests', requires_account: false })]),
    );

    renderDirectLink('guests');

    expect(await screen.findByText('landing:{"simpleSignupTypeId":"guests"}')).toBeInTheDocument();
  });

  it('asks to sign in for a type that needs a full account, coming back to the form', async () => {
    vi.mocked(DansshipAPI.eventos.getBySlug).mockResolvedValue(
      landingWith([landingType({ id: 'artists', requires_account: true })]),
    );

    renderDirectLink('artists');

    expect(await screen.findByText(`login:${PageURLS.eventoSignupForm('clausura', 'artists')}`)).toBeInTheDocument();
  });

  it('asks to sign in when the type is unknown or the event fails to load', async () => {
    vi.mocked(DansshipAPI.eventos.getBySlug).mockResolvedValue({
      ok: false,
      data: null,
      status: 404,
      error: null,
    } as never);

    renderDirectLink('guests');

    expect(await screen.findByText(/^login:/)).toBeInTheDocument();
  });
});
