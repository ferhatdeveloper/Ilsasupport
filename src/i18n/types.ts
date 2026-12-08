export type AppLocale = 'tr' | 'en' | 'ar';

export type TranslationDict = Record<string, unknown>;

export type TranslateFn = (
  key: string,
  params?: Record<string, string | number>,
) => string;
