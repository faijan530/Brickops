import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Globe,
  ShieldCheck,
} from 'lucide-react-native';
import { LOCALE_OPTIONS, type SupportedLocale } from '@/core/i18n/locale-registry';
import { radius, spacing } from '@/design-system/tokens';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconCheckCircleGreen,
} from '@/design-system/components/BrickIcons';

type Props = {
  selected: SupportedLocale;
  onSelect: (locale: SupportedLocale) => void;
  onContinue: () => void;
  onBack?: (() => void) | undefined;
  mode?: 'first-launch' | 'change' | undefined;
  busy?: boolean | undefined;
  saveError?: boolean | undefined;
};

// Visual metadata for language cards to give instant recognition
const LOCALE_METADATA: Record<
  SupportedLocale,
  { script: string; scriptColor: string; scriptBg: string; regionLabel: string }
> = {
  'en-IN': {
    script: 'EN',
    scriptColor: '#0F766E',
    scriptBg: '#CCFBF1',
    regionLabel: 'English (India)',
  },
  'hi-IN': {
    script: 'अ',
    scriptColor: '#B45309',
    scriptBg: '#FEF3C7',
    regionLabel: 'Hindi (Devanagari script)',
  },
  'hi-Latn-IN': {
    script: 'Aa',
    scriptColor: '#4338CA',
    scriptBg: '#E0E7FF',
    regionLabel: 'Hindi (Latin script)',
  },
  'mr-IN': {
    script: 'म',
    scriptColor: '#047857',
    scriptBg: '#D1FAE5',
    regionLabel: 'Marathi (Maharashtra)',
  },
};

export function LanguagePicker({
  selected,
  onSelect,
  onContinue,
  onBack,
  mode = 'first-launch',
  busy = false,
  saveError = false,
}: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const isFirstLaunch = mode === 'first-launch';
  const title = isFirstLaunch ? t('language.chooseTitle') : t('language.changeTitle');
  const subtitle = isFirstLaunch ? t('language.chooseSubtitle') : t('language.changeSubtitle');
  const bottomPadding = Math.max(insets.bottom, 20) + 12;

  return (
    <View style={[styles.container, { paddingBottom: bottomPadding }]}>
      {/* Top Header / Hero Area */}
      <MotionView delay={0} duration={260} translateY={-6}>
        {isFirstLaunch ? (
          <View style={styles.heroSection}>
            <View style={styles.heroBrandRow}>
              <View style={styles.heroBrandBadge}>
                <View style={styles.heroBrandIconWrap}>
                  <Building2 size={15} color="#07833F" />
                </View>
                <Text style={styles.heroBrandText}>BrickOps</Text>
              </View>

              <View style={styles.heroLangPill}>
                <Globe size={13} color="#07833F" style={{ marginRight: 4 }} />
                <Text style={styles.heroLangPillText}>App Setup</Text>
              </View>
            </View>
            <Text style={styles.heroTitle}>{title}</Text>
            <Text style={styles.heroSubtitle}>{subtitle}</Text>
          </View>
        ) : (
          <View style={styles.changeHeaderSection}>
            <View style={styles.changeTopNavRow}>
              {onBack ? (
                <PressableMotion
                  style={styles.backButton}
                  scaleOnPress={0.92}
                  onPress={onBack}
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                >
                  <ArrowLeft size={18} color="#0F172A" />
                </PressableMotion>
              ) : (
                <View style={styles.backButtonPlaceholder} />
              )}
              <View style={styles.heroBrandBadge}>
                <View style={styles.heroBrandIconWrap}>
                  <Building2 size={14} color="#07833F" />
                </View>
                <Text style={styles.heroBrandText}>BrickOps</Text>
              </View>
              <View style={styles.globeBadge}>
                <Globe size={16} color="#07833F" />
              </View>
            </View>
            <Text style={styles.changeTitle}>{title}</Text>
            <Text style={styles.changeSubtitle}>{subtitle}</Text>
          </View>
        )}
      </MotionView>

      {/* Language Options List */}
      <View style={styles.optionsList} accessibilityRole="radiogroup">
        {LOCALE_OPTIONS.map((option, index) => {
          const isSelected = option.code === selected;
          const meta = LOCALE_METADATA[option.code] ?? {
            script: option.nativeName.charAt(0),
            scriptColor: '#0D8A58',
            scriptBg: '#ECFDF5',
            regionLabel: option.englishName,
          };

          return (
            <MotionView key={option.code} delay={40 + index * 40} duration={240} translateY={8}>
              <PressableMotion
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                onPress={() => onSelect(option.code)}
                scaleOnPress={0.985}
                style={[
                  styles.optionCard,
                  isSelected ? styles.optionCardSelected : styles.optionCardNormal,
                ]}
              >
                <View style={styles.optionLeft}>
                  {/* Script Avatar Tile */}
                  <View
                    style={[
                      styles.scriptBadge,
                      {
                        backgroundColor: isSelected ? '#0D8A58' : meta.scriptBg,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.scriptBadgeText,
                        {
                          color: isSelected ? '#FFFFFF' : meta.scriptColor,
                        },
                      ]}
                    >
                      {meta.script}
                    </Text>
                  </View>

                  {/* Language Name & Description */}
                  <View style={styles.optionTextCol}>
                    <View style={styles.optionNameRow}>
                      <Text
                        style={[
                          styles.nativeName,
                          isSelected && styles.nativeNameSelected,
                        ]}
                      >
                        {option.nativeName}
                      </Text>
                      {isSelected ? (
                        <View style={styles.activePill}>
                          <Text style={styles.activePillText}>
                            {t('language.current', { defaultValue: 'Selected' })}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.englishName}>{meta.regionLabel}</Text>
                  </View>
                </View>

                {/* Right Selection Indicator */}
                <View style={styles.optionRight}>
                  {isSelected ? (
                    <IconCheckCircleGreen size={24} color="#0D8A58" />
                  ) : (
                    <View style={styles.radioUnchecked} />
                  )}
                </View>
              </PressableMotion>
            </MotionView>
          );
        })}
      </View>

      {/* Reassurance Info Note */}
      <MotionView delay={220} duration={240} translateY={8}>
        <View style={styles.reassuranceCard}>
          <View style={styles.reassuranceIconBadge}>
            <ShieldCheck size={18} color="#0D8A58" />
          </View>
          <Text style={styles.reassuranceText}>
            {t('language.reassurance', {
              defaultValue:
                'Plant records, ledger quantities, and invoice amounts stay completely intact.',
            })}
          </Text>
        </View>
      </MotionView>

      {/* Error Notice */}
      {saveError ? (
        <MotionView delay={0} duration={200} translateY={4}>
          <View style={styles.errorContainer} accessibilityLiveRegion="polite">
            <Text style={styles.errorIcon}>⚠</Text>
            <Text style={styles.errorText}>{t('language.saveError')}</Text>
          </View>
        </MotionView>
      ) : null}

      {/* Bottom Action Area */}
      <MotionView delay={260} duration={260} translateY={10} style={styles.actionMotionWrapper}>
        <View style={styles.actionContainer}>
          <PressableMotion
            accessibilityRole="button"
            accessibilityState={{ disabled: busy }}
            disabled={busy}
            onPress={onContinue}
            scaleOnPress={0.98}
            style={[styles.continueButton, busy && styles.continueButtonDisabled]}
          >
            {busy ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={styles.continueButtonLabel}>
                  {t('common.saving', { defaultValue: 'Saving...' })}
                </Text>
              </View>
            ) : (
              <Text style={styles.continueButtonLabel}>
                {t('common.continue', { defaultValue: 'Continue' })}
              </Text>
            )}
          </PressableMotion>
        </View>
      </MotionView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 24,
    justifyContent: 'space-between',
    gap: spacing.lg,
  },

  // First Launch Hero Header
  heroSection: {
    paddingTop: 10,
    paddingBottom: 4,
    gap: 8,
  },
  heroBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  heroBrandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#A7F3D0',
    gap: 6,
  },
  heroBrandIconWrap: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBrandText: {
    color: '#07833F',
    fontWeight: '900',
    fontSize: 13.5,
    letterSpacing: -0.2,
  },
  heroLangPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  heroLangPillText: {
    color: '#475569',
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  heroTitle: {
    color: '#07152F',
    fontSize: 26,
    lineHeight: 34,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  heroSubtitle: {
    color: '#64748B',
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '500',
  },

  // Change Mode Header
  changeHeaderSection: {
    paddingTop: 4,
    paddingBottom: 4,
    gap: 6,
  },
  changeTopNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  backButtonPlaceholder: {
    width: 40,
    height: 40,
  },
  backIconWrapper: {
    transform: [{ rotate: '180deg' }],
  },
  globeBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DCFCE7',
  },
  changeTitle: {
    color: '#0F172A',
    fontSize: 25,
    lineHeight: 32,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  changeSubtitle: {
    color: '#64748B',
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '500',
  },

  // Options List
  optionsList: {
    gap: 12,
    marginVertical: 4,
  },
  optionCard: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: radius.md + 4,
  },
  optionCardNormal: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  optionCardSelected: {
    backgroundColor: '#F0FDF4',
    borderWidth: 2,
    borderColor: '#0D8A58',
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  optionLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  scriptBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  scriptBadgeText: {
    fontSize: 16,
    fontWeight: '800',
  },
  optionTextCol: {
    flex: 1,
    gap: 2,
  },
  optionNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  nativeName: {
    color: '#0F172A',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  nativeNameSelected: {
    color: '#065F46',
    fontWeight: '800',
  },
  activePill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  activePillText: {
    color: '#0D8A58',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  englishName: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '500',
  },
  optionRight: {
    marginLeft: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioUnchecked: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    backgroundColor: 'transparent',
  },

  // Reassurance Callout
  reassuranceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  reassuranceIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reassuranceIconText: {
    fontSize: 14,
  },
  reassuranceText: {
    flex: 1,
    color: '#64748B',
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '500',
  },

  // Error Banner
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  errorIcon: {
    fontSize: 16,
    color: '#DC2626',
  },
  errorText: {
    flex: 1,
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '600',
  },

  // Action / CTA
  actionMotionWrapper: {
    marginTop: 'auto',
    paddingTop: 8,
  },
  actionContainer: {
    width: '100%',
  },
  continueButton: {
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: '#0D8A58',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  continueButtonDisabled: {
    opacity: 0.65,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  continueButtonLabel: {
    color: '#FFFFFF',
    fontSize: 16.5,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
});
