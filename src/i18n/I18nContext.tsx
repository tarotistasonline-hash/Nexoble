import { ReactNode, createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Globe } from 'lucide-react';
import {
  AppLanguage,
  LANGUAGE_OPTIONS,
  TRANSLATIONS,
  TranslationDict,
  interpolate,
} from './translations';

const LANG_STORAGE_KEY = 'nexoble_lang_v1';

function isValidLang(value: string | null): value is AppLanguage {
  return (
    value === 'es' ||
    value === 'en' ||
    value === 'pt' ||
    value === 'fr' ||
    value === 'zh' ||
    value === 'it' ||
    value === 'de'
  );
}

function detectInitialLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'es';
  try {
    const queryLang = new URLSearchParams(window.location.search).get('lang');
    if (isValidLang(queryLang)) {
      return queryLang;
    }
  } catch {
    // Ignorar si location no está disponible
  }

  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (isValidLang(saved)) {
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
    if (lower.startsWith('it')) return 'it';
    if (lower.startsWith('de')) return 'de';
    if (lower.startsWith('fr')) return 'fr';
    if (lower.startsWith('zh')) return 'zh';
    if (lower.startsWith('pt')) return 'pt';
    if (lower.startsWith('en')) return 'en';
    if (lower.startsWith('es')) return 'es';
  }
  return 'es';
}

function upsertMetaTag(
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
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
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const activeDict = TRANSLATIONS[lang] || TRANSLATIONS.es;
    const seo = activeDict.seo;
    const origin = window.location.origin;
    const canonicalUrl = lang === 'es' ? `${origin}/` : `${origin}/?lang=${lang}`;
    const ogImageUrl = `${origin}/og-cover.jpg`;

    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : lang;
    document.title = seo.title;

    upsertMetaTag('name', 'description', seo.description);
    upsertMetaTag('property', 'og:title', seo.title);
    upsertMetaTag('property', 'og:description', seo.description);
    upsertMetaTag('property', 'og:locale', seo.ogLocale);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('property', 'og:image', ogImageUrl);
    upsertMetaTag('property', 'og:image:alt', seo.imageAlt);
    upsertMetaTag('name', 'twitter:title', seo.title);
    upsertMetaTag('name', 'twitter:description', seo.description);
    upsertMetaTag('name', 'twitter:image', ogImageUrl);
    upsertMetaTag('name', 'twitter:image:alt', seo.imageAlt);
    upsertCanonicalLink(canonicalUrl);

    const jsonLdEl = document.getElementById('dialogia-jsonld');
    if (jsonLdEl) {
      try {
        const parsed = JSON.parse(jsonLdEl.textContent || '{}');
        parsed.url = `${origin}/`;
        parsed.image = ogImageUrl;
        parsed.description = seo.description;
        jsonLdEl.textContent = JSON.stringify(parsed);
      } catch {
        // Mantener JSON-LD inicial si falla el parseo
      }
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

export function LanguageSelector({
  compact = false,
  showIcon = false,
}: {
  compact?: boolean;
  showIcon?: boolean;
}) {
  const { lang, setLang, dict } = useI18n();
  if (showIcon) {
    return (
      <div className="inline-flex items-center gap-1.5 bg-[#0e1219] text-slate-200 border border-white/[0.12] rounded-lg px-2.5 py-1.5 focus-within:ring-2 focus-within:ring-blue-500 shrink-0">
        <Globe className="w-3.5 h-3.5 text-blue-400 shrink-0" aria-hidden="true" />
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value as AppLanguage)}
          aria-label={dict.footer.languageAria}
          className="bg-[#0e1219] text-slate-100 text-xs font-medium focus:outline-none cursor-pointer pr-0.5"
        >
          {LANGUAGE_OPTIONS.map((opt) => (
            <option key={opt.code} value={opt.code} className="bg-[#0e1219] text-slate-100">
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    );
  }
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
