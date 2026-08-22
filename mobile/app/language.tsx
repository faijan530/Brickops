import { router } from 'expo-router';
import { useAppStore } from '@/core/state/app-store';
import { DEFAULT_LOCALE } from '@/core/i18n/locale-registry';
import { LanguageSelectionScreen } from '@/modules/localization/LanguageSelectionScreen';

export default function LanguageScreen() {
  const locale = useAppStore((state) => state.locale) ?? DEFAULT_LOCALE;
  const setLocale = useAppStore((state) => state.setLocale);

  return (
    <LanguageSelectionScreen
      initialLocale={locale}
      mode="change"
      onComplete={(nextLocale) => {
        setLocale(nextLocale);
        if (router.canGoBack()) router.back();
        else router.replace('/(tabs)');
      }}
    />
  );
}
