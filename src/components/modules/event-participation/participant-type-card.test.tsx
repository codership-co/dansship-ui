import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ParticipantTypeCard } from './participant-type-card';
import { landingType } from './participation.fixtures';

import '@core/i18n';

import type { LandingParticipantType } from '@core/api';

function renderCard(type: LandingParticipantType) {
  render(
    <MemoryRouter>
      <ParticipantTypeCard type={type} onStart={vi.fn()} />
    </MemoryRouter>,
  );
}

describe('ParticipantTypeCard with acts', () => {
  afterEach(cleanup);

  it('offers another signup through the group or pair options once she has her own', () => {
    renderCard(
      landingType({
        allows_multiple_acts: true,
        my_signup_id: 'signup-1',
        registration_options: [{ kind: 'single' }, { kind: 'group' }, { kind: 'pair' }],
      }),
    );

    expect(screen.getByRole('button', { name: 'Ver inscripción' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Inscribir un grupo o pareja' })).toBeVisible();
  });

  it('offers nothing else when the type only takes individual signups', () => {
    renderCard(
      landingType({ allows_multiple_acts: true, my_signup_id: 'signup-1', registration_options: [{ kind: 'single' }] }),
    );

    expect(screen.getByRole('button', { name: 'Ver inscripción' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /Inscribir un/ })).toBeNull();
  });

  it('keeps one signup per person on a type without acts', () => {
    renderCard(
      landingType({ my_signup_id: 'signup-1', registration_options: [{ kind: 'single' }, { kind: 'group' }] }),
    );

    expect(screen.queryByRole('button', { name: /Inscribir un/ })).toBeNull();
  });
});
