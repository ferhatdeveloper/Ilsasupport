import { useI18n } from './LanguageContext';
import { LOCALES, LOCALE_META } from './translate';
import type { AppLocale } from './types';

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale, t } = useI18n();

  return (
    <label
      className={`inline-flex items-center gap-1.5 ${compact ? 'text-[11px]' : 'text-xs'}`}
      title={t('common.language')}
    >
      <span className="sr-only">{t('common.language')}</span>
      <select
        value={locale}
        onChange={(e) => setLocale(e.target.value as AppLocale)}
        className="rounded-md border border-white/20 bg-black/40 px-2 py-1 font-semibold text-white outline-none transition hover:border-red-400/60 focus-visible:ring-2 focus-visible:ring-red-500"
        aria-label={t('common.language')}
      >
        {LOCALES.map((code) => (
          <option key={code} value={code} className="bg-[#111] text-white">
            {t(LOCALE_META[code].labelKey)}
          </option>
        ))}
      </select>
    </label>
  );
}
