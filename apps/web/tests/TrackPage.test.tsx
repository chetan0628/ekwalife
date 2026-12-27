import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../src/i18n/I18nContext';
import { TrackPage } from '../src/pages/TrackPage';

function renderTrackPage() {
  return render(
    <I18nProvider>
      <MemoryRouter>
        <TrackPage />
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe('TrackPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('displays honest status summary for a valid report_id and tracking_code', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        status: 200,
        json: async () => ({
          status: 'submitted',
          summary: 'Report received. No responder has accepted this case yet.',
          last_updated_at: '2026-12-27T12:00:00.000Z',
          responder_accepted: false,
        }),
      }),
    );

    renderTrackPage();

    await user.type(
      screen.getByLabelText(/report id/i),
      '11111111-1111-4111-8111-111111111111',
    );
    await user.type(screen.getByLabelText(/tracking code/i), 'ABC12345');
    await user.click(screen.getByRole('button', { name: /check status/i }));

    expect(
      await screen.findByText('Report received. No responder has accepted this case yet.'),
    ).toBeInTheDocument();
  });

  it('shows error when tracking code is invalid', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        status: 404,
        json: async () => ({ error: 'Report not found or invalid tracking code.' }),
      }),
    );

    renderTrackPage();

    await user.type(
      screen.getByLabelText(/report id/i),
      '11111111-1111-4111-8111-111111111111',
    );
    await user.type(screen.getByLabelText(/tracking code/i), 'BADCODE');
    await user.click(screen.getByRole('button', { name: /check status/i }));

    expect(
      await screen.findByText('Report not found or invalid tracking code.'),
    ).toBeInTheDocument();
  });
});
