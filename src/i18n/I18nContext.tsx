import { ReactNode, createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AppLanguage,
  LANGUAGE_OPTIONS,
  TRANSLATIONS,
  TranslationDict,
  interpolate,
} from './translations';

const LANG_STORAGE_KEY = 'nexoble_lang_v1';

function detectInitialLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'es';
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'es' || saved === 'en' || saved === 'pt' || saved === 'fr' || saved === 'zh') {
      return saved;
    }
  } catch {
    // Ignorar si storage no está disponible
  }

  const navLangs =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language || 'es'];

  for (const raw of navLangs) {
    const lower = String(raw || '').toLowerCase();
    if (lower.startsWith('fr')) return 'fr';
    if (lower.startsWith('zh')) return 'zh';
    if (lower.startsWith('pt')) return 'pt';
    if (lower.startsWith('en')) return 'en';
    if (lower.startsWith('es')) return 'es';
  }
  return 'es';
}

interface I18nContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  dict: TranslationDict;
  locale: string;
  fmt: (template: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'es',
  setLang: () => undefined,
  dict: TRANSLATIONS.es,
  locale: 'es-ES',
  fmt: interpolate,
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(detectInitialLanguage);

  const setLang = (next: AppLanguage) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignorar storage bloqueado
    }
  };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang;
    }
  }, [lang]);

  const value = useMemo<I18nContextValue>(() => {
    const dict = TRANSLATIONS[lang] || TRANSLATIONS.es;
    return {
      lang,
      setLang,
      dict,
      locale: dict.locale,
      fmt: interpolate,
    };
  }, [lang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}

export function LanguageSelector({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, dict } = useI18n();
  return (
    <select
      value={lang}
      onChange={(e) => setLang(e.target.value as AppLanguage)}
      aria-label={dict.footer.languageAria}
      className={`bg-[#0e1219] text-slate-200 border border-white/[0.12] rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer ${
        compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      {LANGUAGE_OPTIONS.map((opt) => (
        <option key={opt.code} value={opt.code}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}
