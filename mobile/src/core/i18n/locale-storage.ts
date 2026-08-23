import AsyncStorage from '@react-native-async-storage/async-storage';
import { isSupportedLocale, type SupportedLocale } from './locale-registry';
import type { StoredLocalePreference } from './locale-preference';

const LOCALE_KEY = 'brickops.preference.locale.v1';

function parseStoredPreference(value: string | null): StoredLocalePreference | null {
  if (!value) return null;

  if (isSupportedLocale(value)) {
    return { locale: value, systemLanguageTagAtSelection: null };
  }

  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object') return null;
    const candidate = parsed as Partial<StoredLocalePreference>;
    if (!isSupportedLocale(candidate.locale)) return null;
    return {
      locale: candidate.locale,
      systemLanguageTagAtSelection:
        typeof candidate.systemLanguageTagAtSelection === 'string' ? candidate.systemLanguageTagAtSelection : null
    };
  } catch {
    return null;
  }
}

export async function readStoredLocalePreference(): Promise<StoredLocalePreference | null> {
  try {
    return parseStoredPreference(await AsyncStorage.getItem(LOCALE_KEY));
  } catch {
    return null;
  }
}

export async function writeStoredLocalePreference(
  locale: SupportedLocale,
  systemLanguageTagAtSelection: string | null
): Promise<void> {
  const preference: StoredLocalePreference = { locale, systemLanguageTagAtSelection };
  await AsyncStorage.setItem(LOCALE_KEY, JSON.stringify(preference));
}

export async function clearStoredLocale(): Promise<void> {
  await AsyncStorage.removeItem(LOCALE_KEY);
}
