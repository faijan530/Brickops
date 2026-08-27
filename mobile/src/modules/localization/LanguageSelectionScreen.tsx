import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Screen } from '@/design-system/components/Screen';
import { changeAppLocale, type SupportedLocale } from '@/core/i18n';
import { telemetry } from '@/core/telemetry/telemetry';
import { LanguagePicker } from './LanguagePicker';

type Props = {
  initialLocale: SupportedLocale;
  mode?: 'first-launch' | 'change' | undefined;
  onComplete: (locale: SupportedLocale) => void;
  onBack?: (() => void) | undefined;
};

export function LanguageSelectionScreen({
  initialLocale,
  mode = 'first-launch',
  onComplete,
  onBack,
}: Props) {
  const [selected, setSelected] = useState(initialLocale);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const handleContinue = async () => {
    if (busy) return;
    setBusy(true);
    setSaveError(false);
    try {
      await changeAppLocale(selected);
      onComplete(selected);
    } catch (error) {
      telemetry.captureError(error, 'localization.preference.save');
      setSaveError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      scroll={false}
      style={styles.screenSafeArea}
      contentStyle={styles.screenContent}
    >
      <LanguagePicker
        selected={selected}
        onSelect={(locale) => {
          setSelected(locale);
          setSaveError(false);
        }}
        onContinue={() => void handleContinue()}
        onBack={onBack}
        mode={mode}
        busy={busy}
        saveError={saveError}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#F8F9FA',
    flex: 1,
  },
  screenContent: {
    flex: 1,
    padding: 0,
    backgroundColor: '#F8F9FA',
  },
});
