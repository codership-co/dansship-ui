import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AuthProvider, FeatureFlagsProvider } from '@contexts';
import '@core/i18n';
import { SecureLegalPage } from '@pages/legal.page';

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

describe('SecureLegalPage', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('stays available when the figures page is turned off', async () => {
    vi.stubEnv('VITE_ARE_USER_PAGES_ENABLED', 'true');
    vi.stubEnv('VITE_USER_PAGES', JSON.stringify({ isFiguresPageEnabled: false }));
    render(
      <MemoryRouter>
        <FeatureFlagsProvider>
          <AuthProvider>
            <SecureLegalPage />
          </AuthProvider>
        </FeatureFlagsProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Políticas y condiciones de Dansship' })).toBeInTheDocument();
  });
});
