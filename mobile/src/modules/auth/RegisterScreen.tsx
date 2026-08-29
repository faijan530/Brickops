import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Lock,
  LogIn,
  Mail,
  Percent,
  Phone,
  Receipt,
  ShieldCheck,
  Sparkles,
  User,
  UserPlus,
} from 'lucide-react-native';
import { writeSessionCredentials } from '@/core/auth/secure-session';
import { ApiRequestError } from '@/core/api/client';
import { formatCurrencyINR } from '@/core/i18n';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { authApi } from './api';
import { AuthShell } from './AuthShell';
import { resolvePostAuth } from './post-auth';
import type { PublicPlan } from './types';
import { validateRegistration } from './validation';

function cleanIdentifierInput(value: string): string {
  const shiftMap: Record<string, string> = {
    ')': '0',
    '!': '1',
    '@': '2',
    '#': '3',
    $: '4',
    '%': '5',
    '^': '6',
    '&': '7',
    '*': '8',
    '(': '9',
  };
  return value.replace(/[)!#$%\^&*(]/g, (char) => shiftMap[char] ?? char);
}

const DEFAULT_PLANS: PublicPlan[] = [
  {
    id: '00000000-0000-4000-8000-0000000000f0',
    code: 'FREE',
    name: 'Free',
    trialDays: 0,
    isRecommended: false,
    prices: [{ priceVersionId: '00000000-0000-4000-8100-000000000001', billingCycle: 'MONTHLY', amount: 0, currency: 'INR' }],
    ctaMode: 'START_FREE',
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    code: 'STARTER',
    name: 'Starter',
    trialDays: 14,
    isRecommended: true,
    prices: [
      { priceVersionId: '11c84783-459e-409f-99e9-693caafaa1c6', billingCycle: 'MONTHLY', amount: 499, currency: 'INR' },
      { priceVersionId: 'da9e5014-398f-4a03-bb59-949e76468831', billingCycle: 'YEARLY', amount: 4000, currency: 'INR' },
    ],
    ctaMode: 'START_TRIAL',
  },
];

export function RegisterScreen() {
  const { t } = useTranslation();
  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [gstin, setGstin] = useState('');
  const [plans, setPlans] = useState<PublicPlan[]>(DEFAULT_PLANS);
  const [planCode, setPlanCode] = useState('FREE');
  const [cycle, setCycle] = useState<'MONTHLY' | 'YEARLY'>('YEARLY');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void authApi
      .publicPlans()
      .then((items) => {
        if (Array.isArray(items) && items.length > 0) {
          setPlans(items);
          const preferred =
            items.find((item) => item.isRecommended && item.ctaMode !== 'TALK_TO_SALES') ??
            items.find((item) => item.ctaMode !== 'TALK_TO_SALES');
          if (preferred) setPlanCode(preferred.code);
        }
      })
      .catch(() => {
        // Fallback plans are already active
      });
  }, [t]);

  const selectedPlan = useMemo(
    () => plans.find((plan) => plan.code === planCode) ?? null,
    [plans, planCode]
  );

  const submit = async () => {
    const validation = validateRegistration({
      businessName,
      ownerName,
      mobile,
      password,
      ...(email.trim() ? { email: email.trim() } : {}),
      ...(gstin.trim() ? { gstin: gstin.trim() } : {}),
    });
    if (validation) {
      setError(t(`auth.errors.${validation}`, { defaultValue: 'Please check your registration details.' }));
      return;
    }
    if (!planCode) {
      setError(t('auth.planRequired', { defaultValue: 'Please select a plan to continue.' }));
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const result = await authApi.register({
        businessName: businessName.trim(),
        ownerName: ownerName.trim(),
        mobile,
        password,
        ...(email.trim() ? { email: email.trim() } : {}),
        gstin: gstin.trim() ? gstin.trim().toUpperCase() : null,
        planCode,
        billingCycle: cycle,
      });

      await writeSessionCredentials({
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        sessionId: result.sessionId,
      });

      if (result.subscription?.requiresPaymentBeforeUse) {
        router.replace('/subscription');
        return;
      }
      router.replace(await resolvePostAuth(result.user));
    } catch (cause) {
      setError(
        cause instanceof ApiRequestError && cause.detail.code === 'AUTH_DUPLICATE_ACCOUNT'
          ? t('auth.duplicateAccount', { defaultValue: 'An account with this mobile number or email already exists.' })
          : t('auth.registerFailed', { defaultValue: 'Could not complete registration. Please try again.' })
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={t('auth.registerTitle', { defaultValue: 'Create your BrickOps account' })}
      subtitle={t('auth.registerSubtitle', {
        defaultValue: 'Choose your plan and enter only the details needed to start managing your plant.',
      })}
      showBack={true}
      onBack={() => router.replace('/login')}
      badgeText="14-Day Free Trial"
    >
      <View style={styles.formContainer}>
        {/* Section 1: Business & Plant Info */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconCircle, { backgroundColor: '#E8F8F0' }]}>
              <Building2 size={16} color="#07833F" />
            </View>
            <View>
              <Text style={styles.sectionTitle}>Plant & Business Details</Text>
              <Text style={styles.sectionSub}>Basic profile for vouchers and invoices</Text>
            </View>
          </View>

          {/* Business Name Field */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {t('auth.businessName', { defaultValue: 'Business name' })}{' '}
              <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={styles.inputContainer}>
              <Building2 size={16} color="#64748B" style={styles.inputLeadingIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Apex Brick Industries"
                placeholderTextColor="#94A3B8"
                value={businessName}
                onChangeText={(v) => {
                  setBusinessName(v);
                  if (error) setError(null);
                }}
                autoCapitalize="words"
                editable={!busy}
              />
            </View>
          </View>

          {/* GSTIN Field (Optional) */}
          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.fieldLabel}>
                {t('auth.gstinOptional', { defaultValue: 'GSTIN (optional)' })}
              </Text>
              <Text style={styles.optionalBadge}>Optional</Text>
            </View>
            <View style={styles.inputContainer}>
              <Receipt size={16} color="#64748B" style={styles.inputLeadingIcon} />
              <TextInput
                style={[styles.textInput, styles.codeFont]}
                placeholder="e.g. 27AAAPL1234C1Z5"
                placeholderTextColor="#94A3B8"
                value={gstin}
                onChangeText={(v) => {
                  setGstin(v.toUpperCase());
                  if (error) setError(null);
                }}
                autoCapitalize="characters"
                maxLength={15}
                editable={!busy}
              />
            </View>
          </View>
        </View>

        {/* Section 2: Owner & Login Credentials */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconCircle, { backgroundColor: '#EEF2FF' }]}>
              <User size={16} color="#4F46E5" />
            </View>
            <View>
              <Text style={styles.sectionTitle}>Owner & Login Credentials</Text>
              <Text style={styles.sectionSub}>Used for signing in and multi-plant admin</Text>
            </View>
          </View>

          {/* Owner Name */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {t('auth.ownerName', { defaultValue: 'Owner name' })}{' '}
              <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={styles.inputContainer}>
              <User size={16} color="#64748B" style={styles.inputLeadingIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Vikram Sharma"
                placeholderTextColor="#94A3B8"
                value={ownerName}
                onChangeText={(v) => {
                  setOwnerName(v);
                  if (error) setError(null);
                }}
                autoCapitalize="words"
                editable={!busy}
              />
            </View>
          </View>

          {/* Mobile Number */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {t('auth.mobile', { defaultValue: 'Mobile number' })}{' '}
              <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={styles.inputContainer}>
              <Phone size={16} color="#64748B" style={styles.inputLeadingIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="10-digit mobile number"
                placeholderTextColor="#94A3B8"
                value={mobile}
                onChangeText={(v) => {
                  setMobile(cleanIdentifierInput(v));
                  if (error) setError(null);
                }}
                keyboardType="phone-pad"
                maxLength={10}
                editable={!busy}
              />
            </View>
          </View>

          {/* Password */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {t('auth.password', { defaultValue: 'Password (min 8 chars)' })}{' '}
              <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={styles.inputContainer}>
              <Lock size={16} color="#64748B" style={styles.inputLeadingIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="Create strong password"
                placeholderTextColor="#94A3B8"
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  if (error) setError(null);
                }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                editable={!busy}
              />
              <PressableMotion
                scaleOnPress={0.9}
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeBtn}
              >
                {showPassword ? (
                  <EyeOff size={16} color="#64748B" />
                ) : (
                  <Eye size={16} color="#64748B" />
                )}
              </PressableMotion>
            </View>
          </View>

          {/* Email (Optional) */}
          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.fieldLabel}>
                {t('auth.emailOptional', { defaultValue: 'Email address (optional)' })}
              </Text>
              <Text style={styles.optionalBadge}>Optional</Text>
            </View>
            <View style={styles.inputContainer}>
              <Mail size={16} color="#64748B" style={styles.inputLeadingIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="e.g. owner@plant.com"
                placeholderTextColor="#94A3B8"
                value={email}
                onChangeText={(v) => {
                  setEmail(v);
                  if (error) setError(null);
                }}
                autoCapitalize="none"
                keyboardType="email-address"
                editable={!busy}
              />
            </View>
          </View>
        </View>

        {/* Section 3: Choose Plan & Billing Cycle */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconCircle, { backgroundColor: '#FFFBEB' }]}>
              <Sparkles size={16} color="#D97706" />
            </View>
            <View>
              <Text style={styles.sectionTitle}>
                {t('auth.choosePlan', { defaultValue: 'Choose Subscription Plan' })}
              </Text>
              <Text style={styles.sectionSub}>All plans include full offline sync capability</Text>
            </View>
          </View>

          {/* Billing Cycle Toggle */}
          <View style={styles.cycleToggleRow}>
            {(['YEARLY', 'MONTHLY'] as const).map((cycleOpt) => {
              const isSelected = cycle === cycleOpt;
              return (
                <PressableMotion
                  key={cycleOpt}
                  scaleOnPress={0.96}
                  onPress={() => setCycle(cycleOpt)}
                  style={[
                    styles.cycleOptionBtn,
                    isSelected ? styles.cycleOptionSelected : styles.cycleOptionUnselected,
                  ]}
                >
                  <Text
                    style={[
                      styles.cycleOptionText,
                      isSelected ? styles.cycleOptionTextSelected : styles.cycleOptionTextUnselected,
                    ]}
                  >
                    {cycleOpt === 'YEARLY' ? 'Yearly Billing' : 'Monthly Billing'}
                  </Text>
                  {cycleOpt === 'YEARLY' ? (
                    <View style={styles.saveBadge}>
                      <Text style={styles.saveBadgeText}>SAVE 20%</Text>
                    </View>
                  ) : null}
                </PressableMotion>
              );
            })}
          </View>

          {/* Plan Cards List */}
          <View style={styles.planCardsGrid}>
            {plans
              .filter((plan) => plan.ctaMode !== 'TALK_TO_SALES')
              .map((plan) => {
                const isSelected = plan.code === planCode;
                const price =
                  plan.prices.find((item) => item.billingCycle === cycle) ??
                  plan.prices[0];
                const isFree = !price || price.amount === 0;
                const priceText = isFree ? 'Free (₹0)' : formatCurrencyINR(price.amount);
                const cycleSub = isFree
                  ? ''
                  : `/${cycle === 'YEARLY' && price.billingCycle === 'YEARLY' ? 'yr' : 'mo'}`;

                return (
                  <PressableMotion
                    key={plan.id}
                    scaleOnPress={0.97}
                    onPress={() => setPlanCode(plan.code)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isSelected }}
                    style={[
                      styles.planCard,
                      isSelected ? styles.planCardSelected : styles.planCardUnselected,
                    ]}
                  >
                    <View style={styles.planCardTopRow}>
                      <View style={styles.planTitleCol}>
                        <View style={styles.planTitleWithBadge}>
                          <Text style={styles.planNameText}>{plan.name}</Text>
                          {plan.isRecommended ? (
                            <View style={styles.popularBadge}>
                              <Text style={styles.popularBadgeText}>POPULAR</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text style={styles.planPriceText}>
                          {priceText}
                          <Text style={styles.planCycleSub}>{cycleSub}</Text>
                        </Text>
                      </View>

                      {/* Selected Radio Indicator */}
                      <View
                        style={[
                          styles.radioIndicatorCircle,
                          isSelected ? styles.radioIndicatorSelected : styles.radioIndicatorUnselected,
                        ]}
                      >
                        {isSelected ? <Check size={12} color="#FFFFFF" strokeWidth={2.8} /> : null}
                      </View>
                    </View>

                    <View style={styles.planTrialRow}>
                      <ShieldCheck size={12} color="#07833F" style={{ marginRight: 4 }} />
                      <Text style={styles.planTrialText}>
                        {plan.trialDays > 0
                          ? t('auth.trialDays', { count: plan.trialDays, defaultValue: `${plan.trialDays}-day free trial included` })
                          : 'Instant activation'}
                      </Text>
                    </View>
                  </PressableMotion>
                );
              })}
          </View>
        </View>

        {/* Error Alert Box */}
        {error ? (
          <MotionView delay={10} duration={200} translateY={-3}>
            <View style={styles.errorBox}>
              <AlertCircle size={16} color="#E11D48" style={{ marginRight: 8, marginTop: 1 }} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          </MotionView>
        ) : null}

        {/* Primary Create Account Button */}
        <PressableMotion
          scaleOnPress={0.97}
          onPress={() => void submit()}
          disabled={busy || plans.length === 0}
          accessibilityRole="button"
          accessibilityLabel={busy ? t('auth.creatingAccount') : t('auth.createAccount')}
          style={[styles.primaryButton, (busy || plans.length === 0) && styles.buttonDisabled]}
        >
          {busy ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <View style={styles.btnInnerRow}>
              <UserPlus size={17} color="#FFFFFF" strokeWidth={2.2} style={{ marginRight: 6 }} />
              <Text style={styles.primaryButtonText}>
                {t('auth.createAccount', { defaultValue: 'Create BrickOps Account' })}
              </Text>
            </View>
          )}
        </PressableMotion>

        {/* Sign In Link */}
        <PressableMotion
          scaleOnPress={0.97}
          onPress={() => router.replace('/login')}
          style={styles.signInLinkBtn}
          accessibilityRole="button"
          accessibilityLabel={t('auth.haveAccount', { defaultValue: 'Already have an account? Sign in' })}
        >
          <Text style={styles.signInLinkText}>
            Already have a BrickOps account?{' '}
            <Text style={styles.signInLinkHighlight}>Sign in</Text>
          </Text>
        </PressableMotion>
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  formContainer: {
    gap: 16,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  sectionIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    color: '#07152F',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
  sectionSub: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 0.5,
  },
  fieldGroup: {
    gap: 4,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
  },
  optionalBadge: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '600',
  },
  requiredStar: {
    color: '#E11D48',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 11,
    borderWidth: 1.2,
    borderColor: '#CBD5E1',
    paddingHorizontal: 11,
    height: 44,
  },
  inputLeadingIcon: {
    marginRight: 9,
  },
  textInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#07152F',
    fontWeight: '500',
    paddingVertical: 0,
  },
  codeFont: {
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  eyeBtn: {
    padding: 5,
  },

  // Cycle Toggle
  cycleToggleRow: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 11,
    padding: 3,
    gap: 4,
  },
  cycleOptionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 9,
    gap: 5,
  },
  cycleOptionSelected: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  cycleOptionUnselected: {
    backgroundColor: 'transparent',
  },
  cycleOptionText: {
    fontSize: 12,
    fontWeight: '700',
  },
  cycleOptionTextSelected: {
    color: '#07152F',
  },
  cycleOptionTextUnselected: {
    color: '#64748B',
  },
  saveBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  saveBadgeText: {
    color: '#07833F',
    fontSize: 9,
    fontWeight: '800',
  },

  // Plan Cards
  planCardsGrid: {
    gap: 8,
  },
  planCard: {
    borderRadius: 12,
    borderWidth: 1.4,
    padding: 12,
    gap: 6,
  },
  planCardSelected: {
    backgroundColor: '#F0FDF4',
    borderColor: '#07833F',
  },
  planCardUnselected: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
  },
  planCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  planTitleCol: {
    gap: 2,
  },
  planTitleWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  planNameText: {
    color: '#07152F',
    fontSize: 14,
    fontWeight: '800',
  },
  popularBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  popularBadgeText: {
    color: '#B45309',
    fontSize: 9,
    fontWeight: '800',
  },
  planPriceText: {
    color: '#07833F',
    fontSize: 15,
    fontWeight: '800',
  },
  planCycleSub: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '500',
  },
  radioIndicatorCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioIndicatorSelected: {
    backgroundColor: '#07833F',
  },
  radioIndicatorUnselected: {
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
  },
  planTrialRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  planTrialText: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '500',
  },

  // Error Alert
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFF1F2',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECDD3',
    padding: 10,
  },
  errorText: {
    color: '#BE123C',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    flex: 1,
  },

  // Primary Button
  primaryButton: {
    backgroundColor: '#07833F',
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#07833F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  btnInnerRow: {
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

  // Sign in Link
  signInLinkBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  signInLinkText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '500',
  },
  signInLinkHighlight: {
    color: '#07833F',
    fontWeight: '800',
  },
});
