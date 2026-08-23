import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { writeSessionCredentials } from '@/core/auth/secure-session';
import { ApiRequestError } from '@/core/api/client';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { TextField } from '@/design-system/components/TextField';
import { colors, radius, spacing } from '@/design-system/tokens';
import { formatCurrencyINR } from '@/core/i18n';
import { authApi } from './api';
import { AuthShell } from './AuthShell';
import { resolvePostAuth } from './post-auth';
import type { PublicPlan } from './types';
import { validateRegistration } from './validation';

function cleanIdentifierInput(value: string): string {
  const shiftMap: Record<string, string> = {
    ')': '0', '!': '1', '@': '2', '#': '3', '$': '4',
    '%': '5', '^': '6', '&': '7', '*': '8', '(': '9'
  };
  return value.replace(/[)!#$%\^&*(]/g, (char) => shiftMap[char] ?? char);
}

export function RegisterScreen() {
  const { t } = useTranslation();
  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [gstin, setGstin] = useState('');
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [planCode, setPlanCode] = useState('');
  const [cycle, setCycle] = useState<'MONTHLY' | 'YEARLY'>('YEARLY');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void authApi.publicPlans().then((items) => {
      setPlans(items);
      const preferred = items.find((item) => item.isRecommended && item.ctaMode !== 'TALK_TO_SALES')
        ?? items.find((item) => item.ctaMode !== 'TALK_TO_SALES');
      if (preferred) setPlanCode(preferred.code);
    }).catch(() => setError(t('auth.planLoadFailed')));
  }, [t]);

  const selectedPlan = useMemo(() => plans.find((plan) => plan.code === planCode) ?? null, [plans, planCode]);

  const submit = async () => {
    const validation = validateRegistration({
      businessName,
      ownerName,
      mobile,
      password,
      ...(email.trim() ? { email: email.trim() } : {}),
      ...(gstin.trim() ? { gstin: gstin.trim() } : {})
    });
    if (validation) { setError(t(`auth.errors.${validation}`)); return; }
    if (!planCode) { setError(t('auth.planRequired')); return; }
    setBusy(true); setError(null);
    try {
      const result = await authApi.register({
        businessName: businessName.trim(),
        ownerName: ownerName.trim(),
        mobile,
        password,
        ...(email.trim() ? { email: email.trim() } : {}),
        gstin: gstin.trim() ? gstin.trim().toUpperCase() : null,
        planCode,
        billingCycle: cycle
      });
      await writeSessionCredentials({ accessToken: result.accessToken, refreshToken: result.refreshToken, sessionId: result.sessionId });
      if (result.subscription?.requiresPaymentBeforeUse) { router.replace('/subscription'); return; }
      router.replace(await resolvePostAuth(result.user));
    } catch (cause) {
      setError(cause instanceof ApiRequestError && cause.detail.code === 'AUTH_DUPLICATE_ACCOUNT' ? t('auth.duplicateAccount') : t('auth.registerFailed'));
    } finally { setBusy(false); }
  };

  return (
    <AuthShell title={t('auth.registerTitle')} subtitle={t('auth.registerSubtitle')}>
      <View style={styles.form}>
        <TextField label={t('auth.businessName')} value={businessName} onChangeText={setBusinessName} />
        <TextField label={t('auth.ownerName')} value={ownerName} onChangeText={setOwnerName} />
        <TextField label={t('auth.mobile')} value={mobile} onChangeText={(v) => setMobile(cleanIdentifierInput(v))} keyboardType="phone-pad" maxLength={10} />
        <TextField label={t('auth.password')} value={password} onChangeText={setPassword} secureTextEntry />
        <TextField label={t('auth.emailOptional')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
        <TextField label={t('auth.gstinOptional')} value={gstin} onChangeText={setGstin} autoCapitalize="characters" maxLength={15} />

        <Text style={styles.section}>{t('auth.choosePlan')}</Text>
        <View style={styles.planList}>
          {plans.filter((plan) => plan.ctaMode !== 'TALK_TO_SALES').map((plan) => {
            const selected = plan.code === planCode;
            const price = plan.prices.find((item) => item.billingCycle === cycle);
            return (
              <Pressable key={plan.id} accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={() => setPlanCode(plan.code)} style={[styles.plan, selected && styles.planSelected]}>
                <Text style={styles.planName}>{plan.name}</Text>
                <Text style={styles.planMeta}>{price ? formatCurrencyINR(price.amount) : t('auth.priceUnavailable')} · {plan.trialDays > 0 ? t('auth.trialDays', { count: plan.trialDays }) : t('auth.noTrial')}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.cycleRow}>
          {(['MONTHLY', 'YEARLY'] as const).map((value) => (
            <Pressable key={value} onPress={() => setCycle(value)} style={[styles.cycle, cycle === value && styles.cycleSelected]}>
              <Text style={cycle === value ? styles.cycleSelectedText : styles.cycleText}>{t(value === 'MONTHLY' ? 'auth.monthly' : 'auth.yearly')}</Text>
            </Pressable>
          ))}
        </View>
        {selectedPlan ? <Text style={styles.planHint}>{t('auth.selectedPlan', { plan: selectedPlan.name })}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <PrimaryButton label={busy ? t('auth.creatingAccount') : t('auth.createAccount')} onPress={() => void submit()} disabled={busy || plans.length === 0} />
        <Pressable accessibilityRole="button" onPress={() => router.replace('/login')} style={styles.linkButton}><Text style={styles.link}>{t('auth.haveAccount')}</Text></Pressable>
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md }, section: { color: colors.text, fontSize: 16, fontWeight: '800', marginTop: spacing.sm },
  planList: { gap: spacing.sm },
  plan: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, backgroundColor: colors.surface },
  planSelected: { borderColor: colors.primary, borderWidth: 2 },
  planName: { color: colors.text, fontWeight: '800', fontSize: 16 }, planMeta: { color: colors.textMuted, marginTop: 4, lineHeight: 20 },
  cycleRow: { flexDirection: 'row', gap: spacing.sm },
  cycle: { flex: 1, minHeight: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  cycleSelected: { backgroundColor: colors.primarySoft, borderColor: colors.primary }, cycleText: { color: colors.textMuted, fontWeight: '700' }, cycleSelectedText: { color: colors.primary, fontWeight: '800' },
  planHint: { color: colors.textMuted }, error: { color: colors.danger, lineHeight: 20 }, linkButton: { minHeight: 48, justifyContent: 'center', alignItems: 'center' }, link: { color: colors.primary, fontWeight: '800' }
});
