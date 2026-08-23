export const SUPPORTED_LOCALES = ['en-IN', 'hi-IN', 'hi-Latn-IN', 'mr-IN'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: SupportedLocale = 'en-IN';

export type LocaleOption = {
  code: SupportedLocale;
  nativeName: string;
  englishName: string;
  rtl: boolean;
};

export const LOCALE_OPTIONS: readonly LocaleOption[] = [
  { code: 'en-IN', nativeName: 'English', englishName: 'English', rtl: false },
  { code: 'hi-IN', nativeName: 'हिन्दी', englishName: 'Hindi', rtl: false },
  { code: 'hi-Latn-IN', nativeName: 'Hinglish', englishName: 'Hindi (Latin)', rtl: false },
  { code: 'mr-IN', nativeName: 'मराठी', englishName: 'Marathi', rtl: false }
] as const;

export function isSupportedLocale(value: string | null | undefined): value is SupportedLocale {
  return Boolean(value && (SUPPORTED_LOCALES as readonly string[]).includes(value));
}

export function findSupportedLocale(candidates: readonly string[]): SupportedLocale | null {
  for (const candidate of candidates) {
    if (isSupportedLocale(candidate)) return candidate;
    const normalized = candidate.toLowerCase();
    if (normalized.startsWith('hi-latn')) return 'hi-Latn-IN';
    if (normalized.startsWith('hi')) return 'hi-IN';
    if (normalized.startsWith('mr')) return 'mr-IN';
    if (normalized.startsWith('en')) return 'en-IN';
  }
  return null;
}

export function resolveSupportedLocale(candidates: readonly string[]): SupportedLocale {
  return findSupportedLocale(candidates) ?? DEFAULT_LOCALE;
}
