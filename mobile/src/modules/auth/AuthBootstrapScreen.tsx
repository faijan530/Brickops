import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ApiRequestError } from '@/core/api/client';
import { clearSessionCredentials, readSessionCredentials } from '@/core/auth/secure-session';
import { clearLastVerifiedAccess, isOfflineAccessValid, readLastVerifiedAccess } from '@/core/auth/access-snapshot';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { getConnectivitySnapshot, isProbablyOnline } from '@/core/connectivity/network';
import {
  readActivePlantPreference,
  resolveActivePlantId
} from '@/core/plant/plant-preference';
import { useAppStore } from '@/core/state/app-store';
import { IconBrickOpsLogo } from '@/design-system/components/BrickIcons';
import { BrickLoadingSpinner } from '@/design-system/components/BrickLoadingSpinner';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { PrimaryButton } from '@/design-system/components/PrimaryButton';
import { Screen } from '@/design-system/components/Screen';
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
        const savedPlantId = await readActivePlantPreference();
        const offlinePlantId = resolveActivePlantId(savedPlantId, snapshot.allowedPlantIds, null);
        useAuthAccessStore.getState().setAccess('OFFLINE_LAST_VERIFIED', snapshot.user, snapshot.verifiedAt);
        useAuthAccessStore.getState().setPlantReselectionRequired(false);
        useAppStore.getState().setActivePlantId(offlinePlantId);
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
      if (
        cause instanceof ApiRequestError &&
        (cause.detail.kind === 'UNAUTHORIZED' ||
          cause.detail.status === 401 ||
          cause.detail.status === 403 ||
          cause.detail.code === 'SUBSCRIPTION_REQUIRED' ||
          cause.detail.code === 'USER_NOT_FOUND')
      ) {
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

  const handleSignOut = async () => {
    await Promise.all([clearSessionCredentials(), clearLastVerifiedAccess()]);
    useAuthAccessStore.getState().setAccess('ANONYMOUS');
    router.replace('/login');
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

  return (
    <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
      <View style={styles.centerContainer}>
        {error ? (
          <MotionView delay={0} duration={240} style={styles.errorCard}>
            <View style={styles.errorIconTile}>
              <IconBrickOpsLogo size={36} color="#DC2626" />
            </View>
            <Text style={styles.errorTitle}>{t('auth.verifyFailed')}</Text>
            <Text style={styles.errorBody}>{t('auth.verifyFailedBody')}</Text>
            <View style={styles.actionColumn}>
              <PrimaryButton label={t('common.retry')} onPress={retry} />
              <PressableMotion scaleOnPress={0.97} style={styles.switchAccountButton} onPress={handleSignOut}>
                <Text style={styles.switchAccountButtonText}>
                  {t('auth.switchAccount', { defaultValue: 'Sign Out / Switch Account' })}
                </Text>
              </PressableMotion>
            </View>
          </MotionView>
        ) : (
          <MotionView delay={0} duration={300} style={styles.brandCard}>
            {/* Branded Logo Tile */}
            <View style={styles.logoTile}>
              <IconBrickOpsLogo size={42} color="#0D8A58" />
            </View>

            <View style={styles.brandInfo}>
              <Text style={styles.brandTitle}>BrickOps</Text>
              <Text style={styles.brandSubtitle}>Operations & ERP</Text>
            </View>

            {/* Spinner and Status Line */}
            <View style={styles.spinnerRow}>
              <BrickLoadingSpinner size="md" color="#0D8A58" trackColor="#E2E8F0" />
              <Text style={styles.statusText}>{t('auth.checkingAccess')}</Text>
            </View>
          </MotionView>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#F8F9FA',
  },
  screenContent: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerContainer: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandCard: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    width: '100%',
    maxWidth: 320,
  },
  logoTile: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: '#ECFDF5',
    borderWidth: 1.5,
    borderColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  brandInfo: {
    alignItems: 'center',
    gap: 3,
  },
  brandTitle: {
    color: '#0F172A',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  brandSubtitle: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '600',
  },
  spinnerRow: {
    alignItems: 'center',
    gap: 12,
    marginTop: 14,
  },
  statusText: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  errorCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#FEE2E2',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  errorIconTile: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  errorTitle: {
    color: '#0F172A',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  errorBody: {
    color: '#64748B',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  actionColumn: {
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
  switchAccountButton: {
    width: '100%',
    height: 46,
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchAccountButtonText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '600',
  },
});

