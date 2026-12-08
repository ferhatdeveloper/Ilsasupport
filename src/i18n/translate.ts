import type { AppLocale, TranslationDict } from './types';
import tr from './locales/tr';
import en from './locales/en';
import ar from './locales/ar';

export const LOCALES: AppLocale[] = ['tr', 'en', 'ar'];

export const LOCALE_META: Record<
  AppLocale,
  { labelKey: string; htmlLang: string; dir: 'ltr' | 'rtl' }
> = {
  tr: { labelKey: 'lang.tr', htmlLang: 'tr', dir: 'ltr' },
  en: { labelKey: 'lang.en', htmlLang: 'en', dir: 'ltr' },
  ar: { labelKey: 'lang.ar', htmlLang: 'ar', dir: 'rtl' },
};

const catalogs: Record<AppLocale, TranslationDict> = {
  tr: tr as unknown as TranslationDict,
  en: en as unknown as TranslationDict,
  ar: ar as unknown as TranslationDict,
};

export function isAppLocale(value: unknown): value is AppLocale {
  return value === 'tr' || value === 'en' || value === 'ar';
}

function lookup(dict: TranslationDict, path: string): unknown {
  const parts = path.split('.').filter(Boolean);
  let cur: unknown = dict;
  for (const part of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

export function translate(
  locale: AppLocale,
  key: string,
  params?: Record<string, string | number>,
): string {
  const raw =
    lookup(catalogs[locale], key) ??
    lookup(catalogs.tr, key) ??
    key;
  let text = typeof raw === 'string' ? raw : String(raw ?? key);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}

export function detectInitialLocale(): AppLocale {
  try {
    const stored = localStorage.getItem('ilsa_locale');
    if (isAppLocale(stored)) return stored;
  } catch {
    /* ignore */
  }
  try {
    const nav = (navigator.language || '').toLowerCase();
    if (nav.startsWith('ar')) return 'ar';
    if (nav.startsWith('en')) return 'en';
  } catch {
    /* ignore */
  }
  return 'tr';
}

export function applyDocumentLocale(locale: AppLocale): void {
  if (typeof document === 'undefined') return;
  const meta = LOCALE_META[locale];
  document.documentElement.lang = meta.htmlLang;
  document.documentElement.dir = meta.dir;
}
