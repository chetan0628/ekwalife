import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../src/i18n/I18nContext';
import { DRAFT_STORAGE_KEY, loadReportDraft } from '../src/lib/reportDraft';
import { ReportPage } from '../src/pages/ReportPage';

vi.mock('../src/components/LocationMapPicker', () => ({
  default: () => <div data-testid="mock-map">Mock Map</div>,
}));

function renderReportPage() {
  return render(
    <I18nProvider>
      <MemoryRouter>
        <ReportPage />
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe('Offline drafts & connectivity banner', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('saves draft without contact_phone, restores it on reload, and clears it on success', async () => {
    const user = userEvent.setup();
    const { unmount } = renderReportPage();

    await user.selectOptions(screen.getByLabelText(/animal category/i), 'dog_cat');
    await user.type(
      screen.getByLabelText(/description of injury or situation/i),
      'Injured puppy near market',
    );
    await user.type(screen.getByLabelText(/latitude/i), '12.9716');
    await user.type(screen.getByLabelText(/longitude/i), '77.5946');
    await user.type(screen.getByLabelText(/contact phone/i), '+91 9876543210');

    const rawDraft = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    expect(rawDraft).not.toBeNull();
    expect(rawDraft).toContain('Injured puppy near market');
    expect(rawDraft).not.toContain('9876543210');

    // Simulate closing and reopening the page
    unmount();
    renderReportPage();

    expect(screen.getByLabelText(/description of injury or situation/i)).toHaveValue(
      'Injured puppy near market',
    );
    expect(screen.getByLabelText(/contact phone/i)).toHaveValue('');

    // Submit and verify draft is cleared
    const fetchMock = vi.fn().mockResolvedValue({
      status: 201,
      json: async () => ({
        id: '44444444-4444-4444-8444-444444444444',
        status: 'submitted',
        message: 'Report received. No responder has been assigned yet.',
        warnings: [],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await user.click(screen.getByRole('button', { name: /submit report/i }));
    await screen.findByText('Report received. No responder has been assigned yet.');

    expect(loadReportDraft()).toBeNull();
  });

  it('shows the exact offline banner when the device goes offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    renderReportPage();

    expect(
      screen.getByText('You are offline. Your report cannot be sent yet.'),
    ).toBeInTheDocument();

    act(() => {
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
      window.dispatchEvent(new Event('online'));
    });

    expect(
      screen.queryByText('You are offline. Your report cannot be sent yet.'),
    ).not.toBeInTheDocument();
  });
});
