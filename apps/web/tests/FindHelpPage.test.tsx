import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../src/i18n/I18nContext';
import { FindHelpPage } from '../src/pages/FindHelpPage';

vi.mock('../src/components/LocationMapPicker', () => ({
  default: () => <div data-testid="mock-map">Mock Map</div>,
}));

function renderFindHelp() {
  return render(
    <I18nProvider>
      <MemoryRouter>
        <FindHelpPage />
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe('FindHelpPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('lists nearby verified responders with DEMO DATA badge and tap-to-call link', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          results: [
            {
              id: '11111111-1111-4111-8111-111111111111',
              name: 'DEMO Bengaluru Small Animal Clinic',
              type: 'vet_hospital',
              distance_km: 2.1,
              serves_categories: ['dog_cat'],
              public_phone: '0000000000',
              is_demo: true,
            },
          ],
          message: null,
        }),
      }),
    );

    renderFindHelp();

    await user.type(screen.getByLabelText(/latitude/i), '12.9716');
    await user.type(screen.getByLabelText(/longitude/i), '77.5946');
    await user.click(screen.getByRole('button', { name: /search nearby/i }));

    expect(await screen.findByText('DEMO Bengaluru Small Animal Clinic')).toBeInTheDocument();
    expect(screen.getByText('DEMO DATA')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /call: 0000000000/i })).toHaveAttribute(
      'href',
      'tel:0000000000',
    );
  });

  it('shows honest empty message when no verified responders are found', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          results: [],
          message: 'No verified responders found nearby. Please call a local vet or helpline directly.',
        }),
      }),
    );

    renderFindHelp();

    await user.type(screen.getByLabelText(/latitude/i), '12.9716');
    await user.type(screen.getByLabelText(/longitude/i), '77.5946');
    await user.click(screen.getByRole('button', { name: /search nearby/i }));

    expect(
      await screen.findByText(
        'No verified responders found nearby. Please call a local vet or helpline directly.',
      ),
    ).toBeInTheDocument();
  });

  it('shows error banner when directory request fails', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network down')));

    renderFindHelp();

    await user.type(screen.getByLabelText(/latitude/i), '12.9716');
    await user.type(screen.getByLabelText(/longitude/i), '77.5946');
    await user.click(screen.getByRole('button', { name: /search nearby/i }));

    expect(await screen.findByText(/could not reach the directory/i)).toBeInTheDocument();
  });
});
