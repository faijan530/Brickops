import { type PropsWithChildren, useCallback, useEffect, useState } from 'react';
import { getLocales } from 'expo-localization';
import { AppState } from 'react-native';
import { initializeI18n } from '@/core/i18n';
import { writeStoredLocalePreference, readStoredLocalePreference } from '@/core/i18n/locale-storage';
import { resolveLocalePreference } from '@/core/i18n/locale-preference';
import { type SupportedLocale } from '@/core/i18n/locale-registry';
import { useAppStore } from '@/core/state/app-store';
import { LanguageSelectionScreen } from '@/modules/localization/LanguageSelectionScreen';

type GateState =
  | { kind: 'loading' }
  | { kind: 'selecting'; initialLocale: SupportedLocale }
  | { kind: 'ready' };

export function LocalizationGate({ children }: PropsWithChildren) {
  const [state, setState] = useState<GateState>({ kind: 'loading' });
  const setLocale = useAppStore((store) => store.setLocale);

  const reconcileSystemLocale = useCallback(async () => {
    const currentSystemLanguageTag = getLocales()[0]?.languageTag ?? null;
    const stored = await readStoredLocalePreference();
    if (!stored) return;

    const resolution = resolveLocalePreference(stored, currentSystemLanguageTag);
    if (!resolution.systemPreferenceChanged) return;

    await initializeI18n(resolution.locale);
    await writeStoredLocalePreference(resolution.locale, currentSystemLanguageTag);
    setLocale(resolution.locale);
  }, [setLocale]);

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      const currentSystemLanguageTag = getLocales()[0]?.languageTag ?? null;
      const stored = await readStoredLocalePreference();
      const resolution = resolveLocalePreference(stored, currentSystemLanguageTag);

      await initializeI18n(resolution.locale);

      if (resolution.systemPreferenceChanged) {
        await writeStoredLocalePreference(resolution.locale, currentSystemLanguageTag);
      }

      if (cancelled) return;
      setLocale(resolution.locale);
      setState(
        resolution.requiresFirstLaunchConfirmation
          ? { kind: 'selecting', initialLocale: resolution.locale }
          : { kind: 'ready' }
      );
    };

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [setLocale]);

  useEffect(() => {
    if (state.kind !== 'ready') return undefined;
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void reconcileSystemLocale();
    });
    return () => subscription.remove();
  }, [reconcileSystemLocale, state.kind]);

  if (state.kind === 'loading') return null;
  if (state.kind === 'selecting') {
    return (
      <LanguageSelectionScreen
        initialLocale={state.initialLocale}
        onComplete={(locale) => {
          setLocale(locale);
          setState({ kind: 'ready' });
        }}
      />
    );
  }
  return children;
}
