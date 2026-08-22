export const SUPPORTED_LOCALES = ['en-IN', 'hi-IN', 'hi-Latn-IN', 'mr-IN'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];
export const DEFAULT_LOCALE: SupportedLocale = 'en-IN';

export function isSupportedLocale(value: string | null | undefined): value is SupportedLocale {
  return Boolean(value && (SUPPORTED_LOCALES as readonly string[]).includes(value));
}

export function resolveSupportedLocale(candidates: readonly string[]): SupportedLocale {
  for (const candidate of candidates) {
    if (isSupportedLocale(candidate)) return candidate;
    const normalized = candidate.toLowerCase();
    if (normalized.startsWith('hi-latn')) return 'hi-Latn-IN';
    if (normalized.startsWith('hi')) return 'hi-IN';
    if (normalized.startsWith('mr')) return 'mr-IN';
    if (normalized.startsWith('en')) return 'en-IN';
  }
  return DEFAULT_LOCALE;
}
