import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { LOCALE_OPTIONS, type SupportedLocale } from '@/core/i18n/locale-registry';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { colors, radius, spacing, touch } from '@/design-system/tokens';

type Props = {
  selected: SupportedLocale;
  onSelect: (locale: SupportedLocale) => void;
  onContinue: () => void;
  mode?: 'first-launch' | 'change';
  busy?: boolean;
  saveError?: boolean;
};

export function LanguagePicker({
  selected,
  onSelect,
  onContinue,
  mode = 'first-launch',
  busy = false,
  saveError = false
}: Props) {
  const { t } = useTranslation();
  const title = mode === 'first-launch' ? t('language.chooseTitle') : t('language.changeTitle');
  const subtitle = mode === 'first-launch' ? t('language.chooseSubtitle') : t('language.changeSubtitle');

  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>

      <View style={styles.options} accessibilityRole="radiogroup">
        {LOCALE_OPTIONS.map((option) => {
          const isSelected = option.code === selected;
          return (
            <Pressable
              key={option.code}
              accessibilityRole="radio"
              accessibilityState={{ checked: isSelected }}
              onPress={() => onSelect(option.code)}
              style={({ pressed }) => [styles.option, isSelected && styles.optionSelected, pressed && styles.optionPressed]}
            >
              <View style={styles.optionText}>
                <Text style={styles.nativeName}>{option.nativeName}</Text>
                {option.nativeName !== option.englishName ? <Text style={styles.englishName}>{option.englishName}</Text> : null}
              </View>
              <Text style={[styles.check, !isSelected && styles.checkHidden]} accessibilityElementsHidden={!isSelected}>✓</Text>
            </Pressable>
          );
        })}
      </View>

      {saveError ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>{t('language.saveError')}</Text>
      ) : null}

      <PrimaryButton label={t('common.continue')} onPress={onContinue} disabled={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', gap: spacing.xl },
  heading: { gap: spacing.sm },
  title: { color: colors.text, fontSize: 28, lineHeight: 36, fontWeight: '800' },
  subtitle: { color: colors.textMuted, fontSize: 16, lineHeight: 24 },
  options: { gap: spacing.sm },
  option: {
    minHeight: touch.primary,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface
  },
  optionSelected: { borderColor: colors.primary, borderWidth: 2 },
  optionPressed: { opacity: 0.82 },
  optionText: { flex: 1 },
  nativeName: { color: colors.text, fontSize: 18, fontWeight: '700' },
  englishName: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
  check: { color: colors.primary, fontSize: 22, fontWeight: '800', marginLeft: spacing.md },
  checkHidden: { opacity: 0 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 }
});
