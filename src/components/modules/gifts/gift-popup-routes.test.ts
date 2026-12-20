import { afterEach, describe, expect, it } from 'vitest';

import { isGiftPopupQuiet } from './gift-popup-routes';

import { buildProfileResumeState, clearPendingPlanCheckoutIntent, setPendingPlanCheckoutIntent } from '@helpers';

const isQuiet = (pathname: string, search = '', state: unknown = null) => isGiftPopupQuiet({ pathname, search, state });

describe('isGiftPopupQuiet', () => {
  afterEach(() => clearPendingPlanCheckoutIntent());

  it.each([
    '/auth/onboarding',
    '/auth/change-password',
    '/gifts/claim',
    '/profile/gifts',
    '/profile/bookings/recover',
    '/profile/bookings/inscripciones/s1/editar',
    '/payments/result',
    '/studio-rental/result',
    '/eventos/pago-invitado',
    '/eventos/clausura/inscripcion/t1',
  ])('is quiet on %s', path => {
    expect(isQuiet(path)).toBe(true);
  });

  it.each([
    '/',
    '/classes',
    '/profile',
    '/profile/bookings',
    '/plans',
    '/eventos/clausura',
    '/instructor',
    '/admin/reports',
  ])('may show on %s', path => {
    expect(isQuiet(path)).toBe(false);
  });

  it('is quiet when a checkout is about to open', () => {
    expect(isQuiet('/eventos/clausura', '?repagar=p1')).toBe(true);
    expect(isQuiet('/plans', '', buildProfileResumeState({ kind: 'plan', planId: 'plan-1' }))).toBe(true);

    setPendingPlanCheckoutIntent('plan-1');

    expect(isQuiet('/plans')).toBe(true);
  });
});
