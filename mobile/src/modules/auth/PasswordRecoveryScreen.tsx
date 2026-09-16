import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { AlertCircle, ArrowLeft, CheckCircle2, KeyRound, Lock, Smartphone } from 'lucide-react-native';
import { ApiRequestError } from '@/core/api/client';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { AuthShell } from './AuthShell';
import { authApi } from './api';

type Mode = 'request' | 'reset';
const mobilePattern = /^[6-9]\d{9}$/;

export function PasswordRecoveryScreen() {
  const [mode, setMode] = useState<Mode>('request');
  const [mobile, setMobile] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const cleanMobile = (value: string) => setMobile(value.replace(/\D/g, '').slice(0, 10));
  const messageFor = (cause: unknown, fallback: string) => cause instanceof ApiRequestError ? (cause.userMessage || fallback) : fallback;

  const requestRecovery = async () => {
    setError(null); setNotice(null);
    if (!mobilePattern.test(mobile)) { setError('Enter the 10-digit mobile number registered with BrickOps.'); return; }
    setBusy(true);
    try {
      await authApi.forgotPassword(mobile);
      setNotice('If this mobile number is associated with a BrickOps account, your password reset request has been submitted. BrickOps support will contact you after verification.');
    } catch (cause) { setError(messageFor(cause, 'Unable to submit the recovery request. Please try again.')); } finally { setBusy(false); }
  };

  const resetPassword = async () => {
    setError(null); setNotice(null);
    if (!mobilePattern.test(mobile)) { setError('Enter the 10-digit mobile number registered with BrickOps.'); return; }
    if (!code.trim()) { setError('Enter the recovery code provided by BrickOps support.'); return; }
    if (newPassword.length < 8) { setError('New password must be at least 8 characters.'); return; }
    if (newPassword !== confirmPassword) { setError('New password and confirmation do not match.'); return; }
    setBusy(true);
    try {
      await authApi.resetPassword({ mobile, code: code.trim(), newPassword });
      setNotice('Password reset successfully. All previous sessions have been signed out.');
      setDone(true); setCode(''); setNewPassword(''); setConfirmPassword('');
    } catch (cause) { setError(messageFor(cause, 'The recovery code could not be used. Please check it or request a new code.')); } finally { setBusy(false); }
  };

  return <AuthShell title="Password recovery" subtitle="Securely recover access using your registered mobile number." badgeText="Verified Admin-Assisted Recovery">
    <View style={styles.formCard}>
      <PressableMotion scaleOnPress={0.97} onPress={() => router.replace('/login')} style={styles.backButton}><ArrowLeft size={16} color="#475569" /><Text style={styles.backText}>Back to login</Text></PressableMotion>

      {done ? <MotionView delay={0} duration={220} style={styles.successCard}><View style={styles.successIcon}><CheckCircle2 size={28} color="#07833F" /></View><Text style={styles.successTitle}>Password reset complete</Text><Text style={styles.successBody}>{notice}</Text><PressableMotion scaleOnPress={0.97} onPress={() => router.replace('/login')} style={styles.primaryButton}><Text style={styles.primaryButtonText}>Login with new password</Text></PressableMotion></MotionView> : <>
        <View style={styles.modeRow}><PressableMotion scaleOnPress={0.98} onPress={() => { setMode('request'); setError(null); setNotice(null); }} style={[styles.modeButton, mode === 'request' && styles.modeActive]}><Text style={[styles.modeText, mode === 'request' && styles.modeTextActive]}>Request recovery</Text></PressableMotion><PressableMotion scaleOnPress={0.98} onPress={() => { setMode('reset'); setError(null); setNotice(null); }} style={[styles.modeButton, mode === 'reset' && styles.modeActive]}><Text style={[styles.modeText, mode === 'reset' && styles.modeTextActive]}>I have a code</Text></PressableMotion></View>

        <View style={styles.infoCard}><KeyRound size={18} color="#92400E" /><Text style={styles.infoText}>Support verifies account ownership before generating a temporary code. BrickOps will never ask for your existing password.</Text></View>

        {notice ? <View style={styles.noticeBox}><CheckCircle2 size={16} color="#047857" /><Text style={styles.noticeText}>{notice}</Text></View> : null}
        {error ? <View style={styles.errorBox}><AlertCircle size={16} color="#E11D48" /><Text style={styles.errorText}>{error}</Text></View> : null}

        <View style={styles.fieldGroup}><Text style={styles.fieldLabel}>Registered mobile number</Text><View style={styles.inputContainer}><Smartphone size={16} color="#64748B" /><TextInput style={styles.textInput} value={mobile} onChangeText={cleanMobile} keyboardType="phone-pad" maxLength={10} placeholder="9876543210" placeholderTextColor="#94A3B8" editable={!busy} /></View></View>

        {mode === 'reset' ? <><View style={styles.fieldGroup}><Text style={styles.fieldLabel}>Recovery code</Text><View style={styles.inputContainer}><KeyRound size={16} color="#64748B" /><TextInput style={[styles.textInput, styles.codeInput]} value={code} onChangeText={(value) => setCode(value.toUpperCase())} autoCapitalize="characters" placeholder="ABCD-2345" placeholderTextColor="#94A3B8" editable={!busy} /></View></View><View style={styles.fieldGroup}><Text style={styles.fieldLabel}>New password</Text><View style={styles.inputContainer}><Lock size={16} color="#64748B" /><TextInput style={styles.textInput} value={newPassword} onChangeText={setNewPassword} secureTextEntry autoCapitalize="none" placeholder="Minimum 8 characters" placeholderTextColor="#94A3B8" editable={!busy} /></View></View><View style={styles.fieldGroup}><Text style={styles.fieldLabel}>Confirm new password</Text><View style={styles.inputContainer}><Lock size={16} color="#64748B" /><TextInput style={styles.textInput} value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoCapitalize="none" placeholder="Re-enter new password" placeholderTextColor="#94A3B8" editable={!busy} /></View></View></> : null}

        <PressableMotion scaleOnPress={0.97} onPress={() => void (mode === 'request' ? requestRecovery() : resetPassword())} disabled={busy} style={[styles.primaryButton, busy && styles.disabled]}>{busy ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={styles.primaryButtonText}>{mode === 'request' ? 'Submit recovery request' : 'Reset password'}</Text>}</PressableMotion>
        {mode === 'request' && notice ? <PressableMotion scaleOnPress={0.98} onPress={() => { setMode('reset'); setError(null); }} style={styles.linkButton}><Text style={styles.linkText}>I received a recovery code</Text></PressableMotion> : null}
      </>}
    </View>
  </AuthShell>;
}

const styles = StyleSheet.create({
  formCard: { gap: 14 },
  backButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  backText: { color: '#475569', fontSize: 13, fontWeight: '700' },
  modeRow: { flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 12, padding: 4, gap: 4 },
  modeButton: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  modeActive: { backgroundColor: '#FFFFFF', shadowColor: '#0F172A', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 3, elevation: 1 },
  modeText: { color: '#64748B', fontSize: 12.5, fontWeight: '700' },
  modeTextActive: { color: '#0F172A' },
  infoCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#FFFBEB', borderRadius: 12, borderWidth: 1, borderColor: '#FDE68A', padding: 12 },
  infoText: { flex: 1, color: '#92400E', fontSize: 12, lineHeight: 18, fontWeight: '500' },
  noticeBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#ECFDF5', borderRadius: 10, borderWidth: 1, borderColor: '#A7F3D0', padding: 10 },
  noticeText: { flex: 1, color: '#047857', fontSize: 12, lineHeight: 17, fontWeight: '600' },
  errorBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#FFF1F2', borderRadius: 10, borderWidth: 1, borderColor: '#FECDD3', padding: 10 },
  errorText: { flex: 1, color: '#BE123C', fontSize: 12, lineHeight: 17, fontWeight: '600' },
  fieldGroup: { gap: 5 },
  fieldLabel: { color: '#334155', fontSize: 12.5, fontWeight: '700' },
  inputContainer: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1.2, borderColor: '#CBD5E1', paddingHorizontal: 12, height: 48 },
  textInput: { flex: 1, color: '#07152F', fontSize: 14, fontWeight: '500', paddingVertical: 0 },
  codeInput: { fontWeight: '800', letterSpacing: 1.2 },
  primaryButton: { backgroundColor: '#07833F', minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  disabled: { opacity: 0.6 },
  linkButton: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  linkText: { color: '#07833F', fontSize: 13, fontWeight: '700' },
  successCard: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#D1FAE5', padding: 20, alignItems: 'center', gap: 12 },
  successIcon: { width: 56, height: 56, borderRadius: 18, backgroundColor: '#ECFDF5', alignItems: 'center', justifyContent: 'center' },
  successTitle: { color: '#0F172A', fontSize: 19, fontWeight: '800' },
  successBody: { color: '#64748B', fontSize: 13, lineHeight: 19, textAlign: 'center' }
});
