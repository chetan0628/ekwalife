import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../src/i18n/I18nContext';
import { ResponderPage } from '../src/pages/ResponderPage';

describe('ResponderPage', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('hides dev-login when VITE_DEV_AUTH_STUB is not true', () => {
    vi.stubEnv('VITE_DEV_AUTH_STUB', 'false');

    render(
      <I18nProvider>
        <MemoryRouter>
          <ResponderPage />
        </MemoryRouter>
      </I18nProvider>,
    );

    expect(screen.getByText(/responder authentication is not enabled/i)).toBeInTheDocument();
    expect(screen.queryByText(/dev-only responder login/i)).not.toBeInTheDocument();
  });
});
