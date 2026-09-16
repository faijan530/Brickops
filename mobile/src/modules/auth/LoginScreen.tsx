import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  ArrowRight,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  Smartphone,
  Sparkles,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react-native';
import { writeSessionCredentials } from '@/core/auth/secure-session';
import { ApiRequestError } from '@/core/api/client';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { authApi } from './api';
import { AuthShell } from './AuthShell';
import { resolvePostAuth } from './post-auth';
import { validateLogin } from './validation';

function cleanIdentifierInput(value: string): string {
  if (value.includes('@')) return value;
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

export function LoginScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ offline?: string }>();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEmail = identifier.includes('@');

  const submit = async () => {
    const validation = validateLogin(identifier, password);
    if (validation) {
      setError(t(`auth.errors.${validation}`, { defaultValue: 'Please check your login details.' }));
      return;
    }

    setBusy(true);
    setError(null);

    try {
      const result = await authApi.login({ identifier: identifier.trim(), password });
      await writeSessionCredentials({
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        sessionId: result.sessionId,
      });
      router.replace(await resolvePostAuth(result.user));
    } catch (cause) {
      const message =
        cause instanceof ApiRequestError && cause.detail.kind === 'NETWORK'
          ? t('auth.networkRequired', { defaultValue: 'Network connection required for login.' })
          : t('auth.loginFailed', { defaultValue: 'Invalid mobile/email or password.' });
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={t('auth.loginTitle', { defaultValue: 'Welcome back' })}
      subtitle={t('auth.loginSubtitle', {
        defaultValue: 'Login to manage your brick plant, inventory, and operations securely.',
      })}
      badgeText="Multi-Plant Secure Login"
    >
      {/* Offline Notice */}
      {params.offline === '1' ? (
        <View style={styles.offlineNotice}>
          <WifiOff size={16} color="#B45309" style={{ marginRight: 8, marginTop: 1 }} />
          <Text style={styles.offlineNoticeText}>
            {t('auth.firstLoginOnline', {
              defaultValue: 'Initial login requires an active internet connection to authenticate and synchronize plant credentials.',
            })}
          </Text>
        </View>
      ) : null}

      <View style={styles.formCard}>
        <View style={styles.loginCard}>
          {/* Identifier Field (Mobile / Email) */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {t('auth.identifier', { defaultValue: 'Mobile or email' })}{' '}
              <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={styles.inputContainer}>
              <View style={styles.inputLeadingIcon}>
                {isEmail ? (
                  <Mail size={16} color="#64748B" />
                ) : (
                  <Smartphone size={16} color="#64748B" />
                )}
              </View>
              <TextInput
                style={styles.textInput}
                placeholder={t('auth.identifierPlaceholder', { defaultValue: '9876543210 or name@plant.com' })}
                placeholderTextColor="#94A3B8"
                value={identifier}
                onChangeText={(v) => {
                  setIdentifier(cleanIdentifierInput(v));
                  if (error) setError(null);
                }}
                autoCapitalize="none"
                keyboardType="email-address"
                returnKeyType="next"
                editable={!busy}
              />
              {identifier.length > 0 ? (
                <PressableMotion
                  scaleOnPress={0.9}
                  onPress={() => setIdentifier('')}
                  style={styles.clearBtn}
                >
                  <X size={14} color="#94A3B8" />
                </PressableMotion>
              ) : null}
            </View>
          </View>

          {/* Password Field */}
          <View style={styles.fieldGroup}>
            <View style={styles.passwordLabelRow}>
              <Text style={styles.fieldLabel}>
                {t('auth.password', { defaultValue: 'Password' })}{' '}
                <Text style={styles.requiredStar}>*</Text>
              </Text>
              <PressableMotion
                scaleOnPress={0.96}
                onPress={() => router.push('/forgot-password')}
                accessibilityRole="button"
                accessibilityLabel="Forgot password"
              >
                <Text style={styles.forgotPasswordText}>Forgot password?</Text>
              </PressableMotion>
            </View>
            <View style={styles.inputContainer}>
              <View style={styles.inputLeadingIcon}>
                <Lock size={16} color="#64748B" />
              </View>
              <TextInput
                style={styles.textInput}
                placeholder={t('auth.passwordPlaceholder', { defaultValue: 'Enter your password' })}
                placeholderTextColor="#94A3B8"
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  if (error) setError(null);
                }}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                returnKeyType="done"
                onSubmitEditing={() => void submit()}
                editable={!busy}
              />
              <PressableMotion
                scaleOnPress={0.9}
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeBtn}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff size={16} color="#64748B" />
                ) : (
                  <Eye size={16} color="#64748B" />
                )}
              </PressableMotion>
            </View>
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

        {/* Primary Login Button */}
        <PressableMotion
          scaleOnPress={0.97}
          onPress={() => void submit()}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel={busy ? t('auth.signingIn') : t('auth.login')}
          style={[styles.primaryButton, busy && styles.buttonDisabled]}
        >
          {busy ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <View style={styles.btnInnerRow}>
              <LogIn size={17} color="#FFFFFF" strokeWidth={2.2} style={{ marginRight: 6 }} />
              <Text style={styles.primaryButtonText}>
                {t('auth.login', { defaultValue: 'Login' })}
              </Text>
            </View>
          )}
        </PressableMotion>

        {/* Divider */}
        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>NEW TO BRICKOPS?</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* Register Account Button Link */}
        <PressableMotion
          scaleOnPress={0.97}
          onPress={() => router.push('/register')}
          style={styles.registerLinkCard}
          accessibilityRole="button"
          accessibilityLabel={t('auth.createAccount', { defaultValue: 'Create BrickOps account' })}
        >
          <View style={styles.registerLinkLeft}>
            <View style={styles.registerIconCircle}>
              <UserPlus size={16} color="#07833F" />
            </View>
            <View>
              <Text style={styles.registerLinkTitle}>
                {t('auth.createAccount', { defaultValue: 'Create BrickOps account' })}
              </Text>
              <Text style={styles.registerLinkSub}>Start free trial for your brick plant</Text>
            </View>
          </View>
          <ChevronRight size={16} color="#07833F" />
        </PressableMotion>
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  formCard: {
    gap: 14,
  },
  loginCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 12,
  },
  offlineNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 12,
    marginBottom: 4,
  },
  offlineNoticeText: {
    color: '#92400E',
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
    fontWeight: '500',
  },
  fieldGroup: {
    gap: 5,
  },
  fieldLabel: {
    color: '#334155',
    fontSize: 12.5,
    fontWeight: '700',
  },
  passwordLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  forgotPasswordText: {
    color: '#07833F',
    fontSize: 12.5,
    fontWeight: '700',
  },
  requiredStar: {
    color: '#E11D48',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#CBD5E1',
    paddingHorizontal: 12,
    height: 48,
  },
  inputLeadingIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 14,
    color: '#07152F',
    fontWeight: '500',
    paddingVertical: 0,
  },
  clearBtn: {
    padding: 6,
  },
  eyeBtn: {
    padding: 6,
  },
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
  primaryButton: {
    backgroundColor: '#07833F',
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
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
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 4,
    gap: 8,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerText: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  registerLinkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  registerLinkLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  registerIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  registerLinkTitle: {
    color: '#07152F',
    fontSize: 13,
    fontWeight: '700',
  },
  registerLinkSub: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 0.5,
  },
});
