import { render, screen } from '@testing-library/react';
import { createMemoryRouter, MemoryRouter, RouterProvider, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getPrimaryNavItems } from '@components/navigation/nav-items';
import { AuthProvider } from '@contexts';
import { DansshipAPI, type User } from '@core/api';
import { AUTH_SESSION_KEY, PageURLS } from '@core/constants';
import '@core/i18n';
import { SecureFiguresDetailsPage } from '@pages/figures-details.page';
import { SecureFiguresPage } from '@pages/figures.page';

vi.mock('../contexts/feature-flags.context', () => ({
  FEATURE_FLAG: {},
  useEnabledFeatureFlag: () => true,
}));

function LoginProbe() {
  const { state } = useLocation();

  return <p>login, then {(state as { from: { pathname: string } }).from.pathname}</p>;
}

const student: User = {
  id: 'student-1',
  username: 'student',
  baseProfileRedirect: '/',
  email: 'student@example.com',
  name: 'Student',
  isAdmin: false,
  isInstructor: false,
  isCoach: false,
  roles: ['user'],
  permissions: [],
  requiresOnboarding: false,
  onboardingCompleted: true,
  mustChangePassword: false,
  preferredLanguage: 'es',
  joinDate: '2026-01-01T00:00:00.000Z',
  level: 'Beginner',
};

describe('figures need a session', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it.each([PageURLS.figures, PageURLS.figuresById(1)])('sends %s to sign in and remembers the page', async path => {
    const getFigures = vi.spyOn(DansshipAPI.figures, 'getFigures');
    const router = createMemoryRouter(
      [
        {
          path: PageURLS.figures,
          element: (
            <AuthProvider>
              <SecureFiguresPage />
            </AuthProvider>
          ),
        },
        {
          path: '/figures/:id',
          element: (
            <AuthProvider>
              <SecureFiguresDetailsPage />
            </AuthProvider>
          ),
        },
        { path: PageURLS.auth.login, element: <LoginProbe /> },
      ],
      { initialEntries: [path] },
    );
    render(<RouterProvider router={router} />);

    expect(await screen.findByText(`login, then ${path}`)).toBeInTheDocument();
    expect(getFigures).not.toHaveBeenCalled();
  });

  it('opens the catalogue with a session', async () => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    localStorage.setItem(AUTH_SESSION_KEY, '1');
    vi.spyOn(DansshipAPI.auth, 'getProfile').mockResolvedValue(student);
    vi.spyOn(DansshipAPI.figures, 'getFigures').mockResolvedValue({
      ok: true,
      data: { figures: [], total: 0 },
      error: null,
      status: 200,
    } as Awaited<ReturnType<typeof DansshipAPI.figures.getFigures>>);
    render(
      <MemoryRouter>
        <AuthProvider>
          <SecureFiguresPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Catálogo de Figuras' })).toBeInTheDocument();
  });

  it('leaves figures out of the guest menu', () => {
    const links = getPrimaryNavItems(key => key, { isAuthenticated: false }).map(item => item.to);

    expect(links).toContain(PageURLS.classes);
    expect(links).not.toContain(PageURLS.figures);
  });
});
