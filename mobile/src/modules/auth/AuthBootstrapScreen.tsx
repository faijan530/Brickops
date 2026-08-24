import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ApiRequestError } from '@/core/api/client';
import { clearSessionCredentials, readSessionCredentials } from '@/core/auth/secure-session';
import { clearLastVerifiedAccess, isOfflineAccessValid, readLastVerifiedAccess } from '@/core/auth/access-snapshot';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { getConnectivitySnapshot, isProbablyOnline } from '@/core/connectivity/network';
import { useAppStore } from '@/core/state/app-store';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { Screen } from '@/design-system/components/Screen';
import { colors, spacing } from '@/design-system/tokens';
import { resolvePostAuth } from './post-auth';

export function AuthBootstrapScreen() {
  const { t } = useTranslation();
  const [error, setError] = useState(false);

  const bootstrap = async () => {
    useAuthAccessStore.getState().setAccess('BOOTSTRAPPING');
    const [credentials, connectivity, snapshot] = await Promise.all([readSessionCredentials(), getConnectivitySnapshot(), readLastVerifiedAccess()]);

    if (!credentials) {
      useAuthAccessStore.getState().setAccess('ANONYMOUS');
      router.replace('/login');
      return;
    }

    if (!isProbablyOnline(connectivity)) {
      if (isOfflineAccessValid(snapshot)) {
        useAuthAccessStore.getState().setAccess('OFFLINE_LAST_VERIFIED', snapshot.user, snapshot.verifiedAt);
        useAppStore.getState().setActivePlantId(snapshot.allowedPlantIds[0] ?? null);
        router.replace('/(tabs)');
      } else {
        useAuthAccessStore.getState().setAccess('ANONYMOUS');
        router.replace('/login?offline=1');
      }
      return;
    }

    if (!snapshot?.user) {
      useAuthAccessStore.getState().setAccess('ANONYMOUS');
      router.replace('/login');
      return;
    }

    try {
      router.replace(await resolvePostAuth(snapshot.user));
    } catch (cause) {
      if (cause instanceof ApiRequestError && cause.detail.kind === 'UNAUTHORIZED') {
        await Promise.all([clearSessionCredentials(), clearLastVerifiedAccess()]);
        useAuthAccessStore.getState().setAccess('ANONYMOUS');
        router.replace('/login');
        return;
      }
      useAuthAccessStore.getState().setAccess('VERIFY_ERROR', snapshot.user);
      throw cause;
    }
  };

  const retry = () => {
    setError(false);
    void bootstrap().catch(() => setError(true));
  };

  useEffect(() => {
    let active = true;
    void bootstrap().catch(() => {
      if (active) setError(true);
    });
    return () => {
      active = false;
    };
  }, []);

  return <Screen scroll={false}><View style={styles.center}>{error ? <><Text style={styles.title}>{t('auth.verifyFailed')}</Text><Text style={styles.body}>{t('auth.verifyFailedBody')}</Text><PrimaryButton label={t('common.retry')} onPress={retry} /></> : <><ActivityIndicator size="large" color={colors.primary} /><Text style={styles.body}>{t('auth.checkingAccess')}</Text></>}</View></Screen>;
}

const styles = StyleSheet.create({ center: { flex: 1, justifyContent: 'center', gap: spacing.md }, title: { color: colors.text, fontSize: 24, fontWeight: '800' }, body: { color: colors.textMuted, fontSize: 16, lineHeight: 24 } });
