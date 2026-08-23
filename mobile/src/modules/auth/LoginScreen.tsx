import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { writeSessionCredentials } from '@/core/auth/secure-session';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { TextField } from '@/design-system/components/TextField';
import { colors, spacing } from '@/design-system/tokens';
import { ApiRequestError } from '@/core/api/client';
import { authApi } from './api';
import { AuthShell } from './AuthShell';
import { resolvePostAuth } from './post-auth';
import { validateLogin } from './validation';

function cleanIdentifierInput(value: string): string {
  if (value.includes('@')) return value;
  const shiftMap: Record<string, string> = {
    ')': '0', '!': '1', '@': '2', '#': '3', '$': '4',
    '%': '5', '^': '6', '&': '7', '*': '8', '(': '9'
  };
  return value.replace(/[)!#$%\^&*(]/g, (char) => shiftMap[char] ?? char);
}

export function LoginScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ offline?: string }>();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const validation = validateLogin(identifier, password);
    if (validation) { setError(t(`auth.errors.${validation}`)); return; }
    setBusy(true); setError(null);
    try {
      const result = await authApi.login({ identifier: identifier.trim(), password });
      await writeSessionCredentials({ accessToken: result.accessToken, refreshToken: result.refreshToken, sessionId: result.sessionId });
      router.replace(await resolvePostAuth(result.user));
    } catch (cause) {
      const message = cause instanceof ApiRequestError && cause.detail.kind === 'NETWORK'
        ? t('auth.networkRequired')
        : t('auth.loginFailed');
      setError(message);
    } finally { setBusy(false); }
  };

  return (
    <AuthShell title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')}>
      {params.offline === '1' ? <Text style={styles.notice}>{t('auth.firstLoginOnline')}</Text> : null}
      <View style={styles.form}>
        <TextField label={t('auth.identifier')} value={identifier} onChangeText={(v) => setIdentifier(cleanIdentifierInput(v))} autoCapitalize="none" keyboardType="email-address" />
        <TextField label={t('auth.password')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <PrimaryButton label={busy ? t('auth.signingIn') : t('auth.login')} onPress={() => void submit()} disabled={busy} />
        <Pressable accessibilityRole="button" onPress={() => router.push('/register')} style={styles.linkButton}>
          <Text style={styles.link}>{t('auth.createAccount')}</Text>
        </Pressable>
      </View>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  notice: { backgroundColor: colors.warningSoft, color: colors.text, padding: spacing.md, borderRadius: 12, lineHeight: 20 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  linkButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  link: { color: colors.primary, fontWeight: '800' }
});
