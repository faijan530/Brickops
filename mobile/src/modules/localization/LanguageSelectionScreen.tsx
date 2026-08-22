import { useState } from 'react';
import { Screen } from '@/design-system/components/Screen';
import { changeAppLocale, type SupportedLocale } from '@/core/i18n';
import { telemetry } from '@/core/telemetry/telemetry';
import { LanguagePicker } from './LanguagePicker';

type Props = {
  initialLocale: SupportedLocale;
  mode?: 'first-launch' | 'change';
  onComplete: (locale: SupportedLocale) => void;
};

export function LanguageSelectionScreen({ initialLocale, mode = 'first-launch', onComplete }: Props) {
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
    <Screen scroll={false}>
      <LanguagePicker
        selected={selected}
        onSelect={(locale) => {
          setSelected(locale);
          setSaveError(false);
        }}
        onContinue={() => void handleContinue()}
        mode={mode}
        busy={busy}
        saveError={saveError}
      />
    </Screen>
  );
}
