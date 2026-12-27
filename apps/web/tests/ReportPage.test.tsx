import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReportPage } from '../src/pages/ReportPage';

vi.mock('../src/components/LocationMapPicker', () => ({
  default: () => <div data-testid="mock-map">Mock Map</div>,
}));

function renderReportPage() {
  return render(
    <MemoryRouter>
      <ReportPage />
    </MemoryRouter>,
  );
}

describe('ReportPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('shows required-field validation errors when submitting an empty form', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    renderReportPage();

    await user.click(screen.getByRole('button', { name: /submit report/i }));

    expect(screen.getByText(/please choose an animal category/i)).toBeInTheDocument();
    expect(screen.getByText(/please describe the injury or situation/i)).toBeInTheDocument();
    expect(screen.getByText(/please enter a valid latitude/i)).toBeInTheDocument();
    expect(screen.getByText(/please enter a valid longitude/i)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('updates the description character counter live and rejects descriptions over 1000 chars', async () => {
    const user = userEvent.setup();
    renderReportPage();

    expect(screen.getByText('0 / 1000')).toBeInTheDocument();

    const descInput = screen.getByLabelText(/description of injury or situation/i);
    await user.type(descInput, 'Injured dog');
    expect(screen.getByText('11 / 1000')).toBeInTheDocument();

    const oversized = 'a'.repeat(1001);
    await user.clear(descInput);
    await user.click(descInput);
    await user.paste(oversized);

    expect(screen.getByText('1001 / 1000')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/animal category/i), 'dog_cat');
    await user.type(screen.getByLabelText(/latitude/i), '12.9716');
    await user.type(screen.getByLabelText(/longitude/i), '77.5946');
    await user.click(screen.getByRole('button', { name: /submit report/i }));

    expect(screen.getByText(/description must be at most 1000 characters/i)).toBeInTheDocument();
  });

  it('shows coordinate range errors for out-of-bounds latitude and longitude', async () => {
    const user = userEvent.setup();
    renderReportPage();

    await user.selectOptions(screen.getByLabelText(/animal category/i), 'bird');
    await user.type(
      screen.getByLabelText(/description of injury or situation/i),
      'Injured kite near park gate',
    );
    await user.type(screen.getByLabelText(/latitude/i), '95');
    await user.type(screen.getByLabelText(/longitude/i), '-181');
    await user.click(screen.getByRole('button', { name: /submit report/i }));

    expect(screen.getByText(/latitude must be between -90 and 90/i)).toBeInTheDocument();
    expect(screen.getByText(/longitude must be between -180 and 180/i)).toBeInTheDocument();
  });

  it('renders the exact honest success message and report ID on 201', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue({
      status: 201,
      json: async () => ({
        id: '11111111-1111-4111-8111-111111111111',
        status: 'submitted',
        message: 'Report received. No responder has been assigned yet.',
        warnings: [],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    renderReportPage();

    await user.selectOptions(screen.getByLabelText(/animal category/i), 'wildlife');
    expect(
      screen.getByText(/routed to authorized wildlife responders/i),
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/description of injury or situation/i),
      'Injured barn owl on compound wall',
    );
    await user.type(screen.getByLabelText(/latitude/i), '12.9716');
    await user.type(screen.getByLabelText(/longitude/i), '77.5946');
    await user.click(screen.getByRole('button', { name: /submit report/i }));

    expect(
      await screen.findByText('Report received. No responder has been assigned yet.'),
    ).toBeInTheDocument();
    expect(screen.getByText('11111111-1111-4111-8111-111111111111')).toBeInTheDocument();
    expect(screen.queryByText(/help is on the way/i)).not.toBeInTheDocument();
  });

  it('renders a helpful retry + local vet/helpline message when API returns 503', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue({
      status: 503,
      json: async () => ({
        error:
          'We could not save your report right now. Please try again shortly, or call a local veterinary hospital or animal helpline directly.',
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    renderReportPage();

    await user.selectOptions(screen.getByLabelText(/animal category/i), 'dog_cat');
    await user.type(
      screen.getByLabelText(/description of injury or situation/i),
      'Limping stray dog near bus stop',
    );
    await user.type(screen.getByLabelText(/latitude/i), '12.9716');
    await user.type(screen.getByLabelText(/longitude/i), '77.5946');
    await user.click(screen.getByRole('button', { name: /submit report/i }));

    expect(await screen.findByText(/service temporarily unavailable/i)).toBeInTheDocument();
    expect(screen.getByText(/call a local veterinary hospital or animal helpline/i)).toBeInTheDocument();
  });

  it('still allows manual coordinate submission when browser geolocation is denied', async () => {
    const user = userEvent.setup();
    const getCurrentPositionMock = vi.fn((_success, error) => {
      error({ code: 1, message: 'User denied Geolocation' });
    });
    vi.stubGlobal('navigator', {
      geolocation: { getCurrentPosition: getCurrentPositionMock },
    });

    const fetchMock = vi.fn().mockResolvedValue({
      status: 201,
      json: async () => ({
        id: '22222222-2222-4222-8222-222222222222',
        status: 'submitted',
        message: 'Report received. No responder has been assigned yet.',
        warnings: [],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    renderReportPage();

    await user.click(screen.getByRole('button', { name: /use my current location/i }));
    expect(await screen.findByText(/permission denied or unavailable/i)).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/animal category/i), 'livestock');
    await user.type(
      screen.getByLabelText(/description of injury or situation/i),
      'Injured calf near highway exit',
    );
    await user.type(screen.getByLabelText(/latitude/i), '19.0760');
    await user.type(screen.getByLabelText(/longitude/i), '72.8777');
    await user.click(screen.getByRole('button', { name: /submit report/i }));

    expect(
      await screen.findByText('Report received. No responder has been assigned yet.'),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/reports',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"latitude":19.076'),
      }),
    );
  });
});
