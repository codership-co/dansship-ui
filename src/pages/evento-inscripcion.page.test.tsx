import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SignedOutSignupRedirect } from './evento-inscripcion.page';

import { artistForm, landingType } from '@components/modules/event-participation/participation.fixtures';
import { DansshipAPI, DansshipAPIError, type EventLanding, type LandingParticipantType } from '@core/api';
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
    vi.spyOn(DansshipAPI.guestCheckout, 'getForm');
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('sells a simple registration type here as a guest purchase, without signing in', async () => {
    vi.mocked(DansshipAPI.eventos.getBySlug).mockResolvedValue(
      landingWith([landingType({ id: 'guests', requires_account: false })]),
    );
    vi.mocked(DansshipAPI.guestCheckout.getForm).mockResolvedValue({
      ok: true,
      data: {
        ...artistForm,
        participant_type_id: 'guests',
        participant_type_name: 'Invitados',
        fields: [],
        registration_options: [{ kind: 'single' }],
        family_minors: [],
        my_signup_id: null,
        terms: null,
      },
      status: 200,
      error: null,
    } as never);

    renderDirectLink('guests');

    expect(await screen.findByRole('heading', { name: '¿Quién asiste?' })).toBeInTheDocument();
    expect(DansshipAPI.guestCheckout.getForm).toHaveBeenCalledWith('clausura', 'guests');
    expect(screen.getByRole('link', { name: 'Inicia sesión' })).toHaveAttribute('href', PageURLS.auth.login);
    expect(screen.queryByText(/login:/)).toBeNull();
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

  it('says that the event already happened instead of not finding it', async () => {
    vi.mocked(DansshipAPI.eventos.getBySlug).mockResolvedValue(
      landingWith([landingType({ id: 'guests', requires_account: false })]),
    );
    vi.mocked(DansshipAPI.guestCheckout.getForm).mockResolvedValue({
      ok: false,
      data: null,
      status: 409,
      error: new DansshipAPIError({ error_code: 'EVENT_FINISHED' } as never, 409, 'This event already happened'),
    } as never);

    renderDirectLink('guests');

    expect(await screen.findByText('Este evento ya pasó y no recibe más inscripciones.')).toBeInTheDocument();
  });
});
