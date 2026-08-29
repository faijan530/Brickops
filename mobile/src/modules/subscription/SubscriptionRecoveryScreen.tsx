import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { clearSessionCredentials } from '@/core/auth/secure-session';
import { clearLastVerifiedAccess } from '@/core/auth/access-snapshot';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { IconShieldAlert, IconBrickOpsLogo } from '@/design-system/components/BrickIcons';
import { LogOut, RefreshCw } from 'lucide-react-native';

export function SubscriptionRecoveryScreen() {
  const { t } = useTranslation();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await Promise.all([clearSessionCredentials(), clearLastVerifiedAccess()]);
      useAuthAccessStore.getState().setAccess('ANONYMOUS');
      router.replace('/login');
    } catch {
      router.replace('/login');
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
      <View style={styles.centerWrapper}>
        <MotionView delay={0} duration={300} style={styles.card}>
          <View style={styles.iconCircle}>
            <IconShieldAlert size={36} color="#DC2626" />
          </View>

          <View style={styles.badgePill}>
            <Text style={styles.badgeText}>
              {t('subscription.statusAlert', { defaultValue: 'SUBSCRIPTION NOTICE' })}
            </Text>
          </View>

          <Text style={styles.title}>
            {t('subscription.ownerTitle', { defaultValue: 'Could not verify access' })}
          </Text>

          <Text style={styles.body}>
            {t('subscription.ownerBody', {
              defaultValue: 'BrickOps could not safely verify your subscription. Check the internet and try again.',
            })}
          </Text>

          <View style={styles.actionColumn}>
            <PressableMotion
              scaleOnPress={0.97}
              style={styles.retryButton}
              onPress={() => router.replace('/')}
            >
              <RefreshCw size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text style={styles.retryButtonText}>
                {t('common.retry', { defaultValue: 'Retry Connection' })}
              </Text>
            </PressableMotion>

            <PressableMotion
              scaleOnPress={0.97}
              style={styles.logoutButton}
              onPress={handleLogout}
              disabled={isLoggingOut}
            >
              <LogOut size={17} color="#64748B" style={{ marginRight: 8 }} />
              <Text style={styles.logoutButtonText}>
                {t('auth.switchAccount', { defaultValue: 'Sign Out / Switch Account' })}
              </Text>
            </PressableMotion>
          </View>
        </MotionView>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#F8FAFC',
  },
  screenContent: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  centerWrapper: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.08)',
    padding: 28,
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FEF2F2',
    borderWidth: 1.5,
    borderColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  badgePill: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    marginBottom: 10,
  },
  badgeText: {
    color: '#B91C1C',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  title: {
    color: '#0F172A',
    fontSize: 21,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  body: {
    color: '#64748B',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  actionColumn: {
    width: '100%',
    gap: 10,
  },
  retryButton: {
    width: '100%',
    height: 48,
    backgroundColor: '#0D8A58',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 2,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  logoutButton: {
    width: '100%',
    height: 46,
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutButtonText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '600',
  },
});
