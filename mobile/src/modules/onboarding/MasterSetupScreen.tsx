import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  ArrowRight,
  Boxes,
  Check,
  CheckCircle2,
  Layers,
  Receipt,
  Scale,
  Sparkles,
} from 'lucide-react-native';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { resolvePostAuth } from '@/modules/auth/post-auth';
import { OnboardingShell } from './OnboardingShell';
import { onboardingApi } from './api';

const DEFAULT_SECTIONS = [
  {
    id: 'bricks',
    icon: Layers,
    iconColor: '#059669',
    iconBg: '#ECFDF5',
    title: 'Brick Sizes & Types',
    badge: 'Standard Profiles',
    description: 'Pre-calibrated with 9x4x3 & 9x4x4 dimensions, auto-weight and pricing formulas.',
    chips: ['Fly Ash (9x4x3)', 'Red Clay Brick', 'Paver Blocks', 'Solid Blocks'],
  },
  {
    id: 'uom',
    icon: Scale,
    iconColor: '#4F46E5',
    iconBg: '#EEF2FF',
    title: 'Measurement Units (UOM)',
    badge: 'GST Compliant',
    description: 'Units for production counts, raw material deliveries, and customer invoices.',
    chips: ['Pieces (Pcs)', 'Brass', 'Tons (MT)', 'Bags (50kg)', 'Truck Load'],
  },
  {
    id: 'materials',
    icon: Boxes,
    iconColor: '#D97706',
    iconBg: '#FEF3C7',
    title: 'Raw Material Catalogue',
    badge: 'Stock Tracking',
    description: 'Inventory items configured for auto-consumption recipes and low-stock alerts.',
    chips: ['Fly Ash', 'Cement (53G/PPC)', 'Stone Dust', 'Lime / Gypsum', 'Sand'],
  },
  {
    id: 'expenses',
    icon: Receipt,
    iconColor: '#7E22CE',
    iconBg: '#F3E8FF',
    title: 'Expense & Labour Categories',
    badge: 'P&L Tagged',
    description: 'Pre-set accounts for daily fuel/diesel logs, kiln maintenance, and labour wage payouts.',
    chips: ['Fuel / Diesel', 'Kiln Maintenance', 'Loading / Unloading', 'Electricity / DG'],
  },
];

export function MasterSetupScreen() {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await onboardingApi.completeDefaults();
      const user = useAuthAccessStore.getState().user;
      if (!user) {
        router.replace('/');
        return;
      }
      const destination = await resolvePostAuth(user);
      router.replace(destination);
    } catch {
      setError(
        t('onboarding.defaultsFailed', {
          defaultValue: 'Could not prepare defaults. Please check connection and try again.',
        })
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <OnboardingShell
      currentStep={3}
      stepBadgeText={t('onboarding.stepMasters', { defaultValue: 'Step 3 of 4 • Industry Masters' }).toUpperCase()}
      title={t('onboarding.mastersTitle', { defaultValue: 'Prepare plant defaults' })}
      subtitle={t('onboarding.mastersSubtitle', {
        defaultValue: 'Start with industry-standard brick configurations. You can customize or add more anytime.',
      })}
    >
      <View style={styles.container}>
        {/* Defaults Showcase Cards */}
        <View style={styles.cardsList}>
          {DEFAULT_SECTIONS.map((section, idx) => {
            const IconComponent = section.icon;
            return (
              <MotionView key={section.id} delay={30 * (idx + 1)} duration={220} translateY={4}>
                <View style={styles.masterCard}>
                  {/* Card Header */}
                  <View style={styles.cardHeader}>
                    <View style={[styles.cardIconWrap, { backgroundColor: section.iconBg }]}>
                      <IconComponent size={16} color={section.iconColor} />
                    </View>
                    <View style={styles.cardTitleWrap}>
                      <Text style={styles.cardTitle}>{section.title}</Text>
                      <Text style={styles.cardDesc}>{section.description}</Text>
                    </View>
                    <View style={styles.cardBadge}>
                      <Text style={styles.cardBadgeText}>{section.badge}</Text>
                    </View>
                  </View>

                  {/* Chips Preview */}
                  <View style={styles.chipsContainer}>
                    {section.chips.map((chip) => (
                      <View key={chip} style={styles.chipPill}>
                        <Check size={10} color="#059669" style={{ marginRight: 3 }} />
                        <Text style={styles.chipText}>{chip}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </MotionView>
            );
          })}
        </View>

        {/* Customization Guarantee Callout */}
        <View style={styles.guaranteeBanner}>
          <View style={styles.guaranteeIconWrap}>
            <CheckCircle2 size={16} color="#059669" />
          </View>
          <View style={styles.guaranteeContent}>
            <Text style={styles.guaranteeTitle}>100% Customizable Anytime</Text>
            <Text style={styles.guaranteeText}>
              All brick sizes, rates, units, raw material formulas and expense categories can be customized later in Settings.
            </Text>
          </View>
        </View>

        {/* Error Display */}
        {error && (
          <MotionView delay={0} duration={180} translateY={-2}>
            <View style={styles.errorBox}>
              <AlertCircle size={16} color="#B42318" style={{ marginTop: 1 }} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          </MotionView>
        )}

        {/* Action Button */}
        <PressableMotion
          scaleOnPress={0.97}
          onPress={() => void submit()}
          disabled={busy}
          style={[styles.primaryButton, busy && styles.primaryButtonDisabled]}
          accessibilityRole="button"
          accessibilityLabel="Use defaults and finish setup"
        >
          {busy ? (
            <View style={styles.btnContentRow}>
              <ActivityIndicator color="#FFFFFF" size="small" />
              <Text style={styles.primaryButtonText}>
                {t('onboarding.settingUp', { defaultValue: 'Preparing BrickOps Workspace…' })}
              </Text>
            </View>
          ) : (
            <View style={styles.btnContentRow}>
              <Sparkles size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text style={styles.primaryButtonText}>
                {t('onboarding.useDefaults', { defaultValue: 'Use defaults & finish setup' })}
              </Text>
              <ArrowRight size={18} color="#FFFFFF" style={{ marginLeft: 6 }} />
            </View>
          )}
        </PressableMotion>
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  cardsList: {
    gap: 12,
  },
  masterCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  cardIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  cardTitleWrap: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    color: '#07152F',
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  cardDesc: {
    color: '#64748B',
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '500',
  },
  cardBadge: {
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardBadgeText: {
    color: '#475569',
    fontSize: 9.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  chipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 7,
    paddingVertical: 3.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chipText: {
    color: '#334155',
    fontSize: 10.5,
    fontWeight: '600',
  },
  guaranteeBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  guaranteeIconWrap: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  guaranteeContent: {
    flex: 1,
    gap: 2,
  },
  guaranteeTitle: {
    color: '#166534',
    fontSize: 12.5,
    fontWeight: '800',
  },
  guaranteeText: {
    color: '#15803D',
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '500',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FDECEC',
    borderWidth: 1,
    borderColor: '#FECDCA',
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  errorText: {
    flex: 1,
    color: '#B42318',
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  primaryButton: {
    backgroundColor: '#07833F',
    borderRadius: 12,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    shadowColor: '#07833F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
    marginTop: 4,
  },
  primaryButtonDisabled: {
    opacity: 0.7,
  },
  btnContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
});
