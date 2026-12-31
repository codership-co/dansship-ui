import { cleanup, render, screen } from '@testing-library/react';
import { createMemoryRouter, MemoryRouter, RouterProvider, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getPrimaryNavItems } from '@components/navigation/nav-items';
import { AuthProvider } from '@contexts';
import { DansshipAPI, type Figure, type User } from '@core/api';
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

vi.stubGlobal(
  'IntersectionObserver',
  class {
    observe() {}
    disconnect() {}
  },
);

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
  afterEach(cleanup);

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

  describe('with a session', () => {
    const openCatalogue = (figures: Array<Figure>) => {
      localStorage.setItem(AUTH_SESSION_KEY, '1');
      vi.spyOn(DansshipAPI.auth, 'getProfile').mockResolvedValue(student);
      vi.spyOn(DansshipAPI.figures, 'getFigures').mockResolvedValue({
        ok: true,
        data: { figures, total: figures.length },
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
    };

    it('announces the library while no figures are loaded, without filters', async () => {
      openCatalogue([]);

      expect(
        await screen.findByRole('heading', { name: 'Estamos preparando la biblioteca de figuras' }),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Agendar una clase' })).toHaveAttribute('href', PageURLS.classes);
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });

    it('shows the catalogue and its filters once there are figures', async () => {
      openCatalogue([{ id: 1, name: 'Ayesha', type: 'inverts', difficulty: 'advance' } as Figure]);

      expect(await screen.findByRole('heading', { name: 'Ayesha' })).toBeInTheDocument();
      expect(screen.getAllByRole('textbox').length).toBeGreaterThan(0);
      expect(screen.queryByText('Estamos preparando la biblioteca de figuras')).not.toBeInTheDocument();
    });
  });

  it('links figures only from the side menu of someone signed in', () => {
    const links = (options: Parameters<typeof getPrimaryNavItems>[1]) =>
      getPrimaryNavItems(key => key, options).map(item => item.to);

    expect(links({ isAuthenticated: true, showFigures: true })).toContain(PageURLS.figures);
    expect(links({ isAuthenticated: true })).not.toContain(PageURLS.figures);
    expect(links({ isAuthenticated: false, showFigures: true })).not.toContain(PageURLS.figures);
  });
});
