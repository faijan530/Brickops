import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { DEFAULT_LOCALE, type SupportedLocale } from './locale-registry';
import { TRANSLATIONS } from './resources';
import { MODULE_TRANSLATIONS } from './module-resources';
import { writeStoredLocalePreference } from './locale-storage';

let initialization: Promise<void> | null = null;

function combinedResources() {
  return Object.fromEntries(Object.entries(TRANSLATIONS).map(([code, translation]) => [
    code,
    { translation: { ...translation, ...(MODULE_TRANSLATIONS[code as keyof typeof MODULE_TRANSLATIONS] ?? {}) } }
  ]));
}

export function initializeI18n(locale: SupportedLocale): Promise<void> {
  if (i18n.isInitialized) return i18n.changeLanguage(locale).then(() => undefined);
  if (!initialization) {
    initialization = i18n.use(initReactI18next).init({
      resources: combinedResources(), lng: locale, fallbackLng: DEFAULT_LOCALE,
      supportedLngs: Object.keys(TRANSLATIONS), load: 'currentOnly', interpolation: { escapeValue: false }, returnNull: false
    }).then(() => undefined).catch((error) => { initialization = null; throw error; });
  }
  return initialization;
}

export async function changeAppLocale(locale: SupportedLocale): Promise<void> {
  const systemLanguageTag = getLocales()[0]?.languageTag ?? null;
  await writeStoredLocalePreference(locale, systemLanguageTag);
  if (!i18n.isInitialized) await initializeI18n(locale); else await i18n.changeLanguage(locale);
}

export { i18n };
export * from './locale-registry';
export * from './formatters';
