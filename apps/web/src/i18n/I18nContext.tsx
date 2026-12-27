import { createContext, ReactNode, useContext, useState } from 'react';
import { en, TranslationKeys } from './en';
import { kn } from './kn';

export type Language = 'en' | 'kn';

const LANG_STORAGE_KEY = 'ekwalife_lang';

const TRANSLATIONS: Record<Language, TranslationKeys> = { en, kn };

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: TranslationKeys;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function getInitialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'kn') {
      return saved;
    }
  } catch {
    // Ignore storage access errors.
  }
  return 'en';
}

/**
 * Provides the active language ('en' | 'kn') and remembers the user's choice in localStorage.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(getInitialLanguage);

  function setLang(next: Language) {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors.
    }
  }

  return (
    <I18nContext.Provider value={{ lang, setLang, t: TRANSLATIONS[lang] }}>
      {children}
    </I18nContext.Provider>
  );
}

/**
 * Reads the current translation dictionary and language setter.
 */
export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    return { lang: 'en', setLang: () => {}, t: en };
  }
  return ctx;
}
