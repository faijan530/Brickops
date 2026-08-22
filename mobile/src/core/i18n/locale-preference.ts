import { DEFAULT_LOCALE, findSupportedLocale, type SupportedLocale } from './locale-registry';

export type StoredLocalePreference = {
  locale: SupportedLocale;
  systemLanguageTagAtSelection: string | null;
};

export type LocaleResolution = {
  locale: SupportedLocale;
  requiresFirstLaunchConfirmation: boolean;
  systemPreferenceChanged: boolean;
};

export function resolveLocalePreference(
  stored: StoredLocalePreference | null,
  currentSystemLanguageTag: string | null
): LocaleResolution {
  if (!stored) {
    return {
      locale: currentSystemLanguageTag ? findSupportedLocale([currentSystemLanguageTag]) ?? DEFAULT_LOCALE : DEFAULT_LOCALE,
      requiresFirstLaunchConfirmation: true,
      systemPreferenceChanged: false
    };
  }

  if (
    currentSystemLanguageTag &&
    stored.systemLanguageTagAtSelection &&
    currentSystemLanguageTag !== stored.systemLanguageTagAtSelection
  ) {
    const changedSystemLocale = findSupportedLocale([currentSystemLanguageTag]);
    if (changedSystemLocale) {
      return {
        locale: changedSystemLocale,
        requiresFirstLaunchConfirmation: false,
        systemPreferenceChanged: true
      };
    }
  }

  return {
    locale: stored.locale,
    requiresFirstLaunchConfirmation: false,
    systemPreferenceChanged: false
  };
}
