import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SecureInscripcionEditarPage } from './inscripcion-editar.page';

import { artistForm, mySignup } from '@components/modules/event-participation/participation.fixtures';
import { DansshipAPI, type MySignup } from '@core/api';
import { PageURLS } from '@core/constants';
import '@core/i18n';

vi.mock('@contexts', async importOriginal => ({
  ...(await importOriginal<typeof import('@contexts')>()),
  SecurityGuard: (Component: unknown) => Component,
}));

vi.mock('@components/modules/event-participation', () => ({
  ParticipantSignupForm: () => <p>signup form</p>,
}));

const ok = <T,>(data: T) => ({ ok: true, data, status: 200, error: null }) as never;

function renderPage(signup: MySignup | null) {
  vi.spyOn(DansshipAPI.participation, 'getMine').mockResolvedValue(
    signup ? ok(signup) : ({ ok: false, data: null, status: 404, error: null } as never),
  );

  return render(
    <MemoryRouter initialEntries={[PageURLS.profile.signupEdit('signup-1')]}>
      <Routes>
        <Route path='/profile/bookings/inscripciones/:signupId/editar' element={<SecureInscripcionEditarPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('InscripcionEditarPage', () => {
  beforeEach(() => {
    vi.spyOn(DansshipAPI.participation, 'getForm').mockResolvedValue(ok(artistForm));
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('opens the form while the signup can change', async () => {
    renderPage(mySignup);

    expect(await screen.findByText('signup form')).toBeInTheDocument();
    expect(DansshipAPI.participation.getForm).toHaveBeenCalledWith(mySignup.participant_type_id);
  });

  it('explains a closed signup without asking for its form', async () => {
    renderPage({ ...mySignup, editable: false });

    expect(await screen.findByText('Esta inscripción ya no se puede editar.')).toBeInTheDocument();
    expect(DansshipAPI.participation.getForm).not.toHaveBeenCalled();
  });

  it('says when the signup does not exist', async () => {
    renderPage(null);

    expect(await screen.findByText('No encontramos esta inscripción.')).toBeInTheDocument();
  });
});
