import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../src/App';
import { I18nProvider } from '../src/i18n/I18nContext';

function renderApp(initialRoute = '/') {
  return render(
    <I18nProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <App />
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe('English and Kannada UI switching', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('renders key buttons in English and switches to Kannada when selected', async () => {
    const user = userEvent.setup();
    renderApp('/');

    expect(
      screen.getByRole('button', { name: 'Report an injured animal' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Find help' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'ಕನ್ನಡ' }));

    expect(
      screen.getByRole('button', { name: 'ಗಾಯಗೊಂಡ ಪ್ರಾಣಿಯನ್ನು ವರದಿ ಮಾಡಿ' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ಸಹಾಯ ಪಡೆಯಿರಿ' })).toBeInTheDocument();
    expect(window.localStorage.getItem('ekwalife_lang')).toBe('kn');
  });
});
