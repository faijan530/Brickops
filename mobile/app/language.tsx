import { router } from 'expo-router';
import { useAppStore } from '@/core/state/app-store';
import { DEFAULT_LOCALE } from '@/core/i18n/locale-registry';
import { LanguageSelectionScreen } from '@/modules/localization/LanguageSelectionScreen';

export default function LanguageScreen() {
  const locale = useAppStore((state) => state.locale) ?? DEFAULT_LOCALE;
  const setLocale = useAppStore((state) => state.setLocale);

  const handleBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/more');
  };

  return (
    <LanguageSelectionScreen
      initialLocale={locale}
      mode="change"
      onBack={handleBack}
      onComplete={(nextLocale) => {
        setLocale(nextLocale);
        if (router.canGoBack()) router.back();
        else router.replace('/(tabs)/more');
      }}
    />
  );
}
