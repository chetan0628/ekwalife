import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../src/i18n/I18nContext';
import { AdminPage } from '../src/pages/AdminPage';

describe('AdminPage', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it('hides dev-login when VITE_DEV_AUTH_STUB is disabled', () => {
    vi.stubEnv('VITE_DEV_AUTH_STUB', 'false');

    render(
      <I18nProvider>
        <MemoryRouter>
          <AdminPage />
        </MemoryRouter>
      </I18nProvider>,
    );

    expect(screen.getByText(/admin authentication is not enabled/i)).toBeInTheDocument();
  });

  it('renders aggregate metrics and pending organizations when signed in via dev stub', async () => {
    vi.stubEnv('VITE_DEV_AUTH_STUB', 'true');
    const user = userEvent.setup();

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url: string) => {
        if (url.includes('/organizations/pending')) {
          return {
            ok: true,
            json: async () => ({
              organizations: [
                {
                  id: 'org-1',
                  name: 'DEMO Pending Clinic',
                  type: 'vet_hospital',
                  verification_status: 'pending',
                  serves_categories: ['dog_cat'],
                  service_radius_km: 25,
                  is_demo: true,
                },
              ],
            }),
          };
        }
        if (url.includes('/cases/attention')) {
          return { ok: true, json: async () => ({ needsHumanReview: [], staleUnaccepted: [] }) };
        }
        if (url.includes('/audit-logs')) {
          return { ok: true, json: async () => ({ logs: [] }) };
        }
        return {
          ok: true,
          json: async () => ({
            metrics: {
              total_reports: 10,
              accepted_cases: 6,
              acceptance_rate: 0.6,
              avg_minutes_to_first_acceptance: 8.5,
              avg_minutes_to_resolution: 45,
              unresolved_cases: 4,
            },
          }),
        };
      }),
    );

    render(
      <I18nProvider>
        <MemoryRouter>
          <AdminPage />
        </MemoryRouter>
      </I18nProvider>,
    );

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('DEMO Pending Clinic')).toBeInTheDocument();
    expect(screen.getByText('60%')).toBeInTheDocument();
    expect(screen.getByText('8.5')).toBeInTheDocument();
  });
});
