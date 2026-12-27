import { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';

export interface PageShellProps {
  children: ReactNode;
}

/**
 * Consistent mobile-first page layout with accessible navigation, language switcher, and honest footer.
 */
export function PageShell({ children }: PageShellProps) {
  const { lang, setLang, t } = useI18n();

  const navItems = [
    { to: '/', label: t.nav.home },
    { to: '/report', label: t.nav.report },
    { to: '/find-help', label: t.nav.findHelp },
    { to: '/track', label: t.nav.track },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 text-slate-900">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="text-xl font-bold tracking-tight text-primary-700 hover:text-primary-800"
          >
            {t.brand}
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    [
                      'px-3 py-2 rounded-lg text-sm sm:text-base font-medium min-h-[44px] inline-flex items-center',
                      isActive
                        ? 'bg-primary-100 text-primary-800 font-semibold'
                        : 'text-slate-700 hover:bg-slate-100',
                    ].join(' ')
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="flex items-center gap-1 border-l border-slate-200 pl-2">
              <span className="sr-only">{t.language.label}</span>
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={[
                  'px-2.5 py-1.5 rounded-lg text-sm font-medium min-h-[40px]',
                  lang === 'en'
                    ? 'bg-primary-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
                ].join(' ')}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('kn')}
                aria-pressed={lang === 'kn'}
                className={[
                  'px-2.5 py-1.5 rounded-lg text-sm font-medium min-h-[40px]',
                  lang === 'kn'
                    ? 'bg-primary-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200',
                ].join(' ')}
              >
                ಕನ್ನಡ
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6 sm:py-8">{children}</main>

      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-3xl mx-auto px-4 py-5 text-sm text-slate-600 space-y-1">
          <p className="font-medium text-slate-800">{t.footer.title}</p>
          <p>{t.footer.disclaimer}</p>
        </div>
      </footer>
    </div>
  );
}
