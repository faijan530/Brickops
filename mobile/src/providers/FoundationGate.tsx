import { type PropsWithChildren, useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getDatabase } from '@/core/storage/database';
import { telemetry } from '@/core/telemetry/telemetry';
import { IconBrickOpsLogo } from '@/design-system/components/BrickIcons';
import { BrickLoadingSpinner } from '@/design-system/components/BrickLoadingSpinner';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import { colors, radius, spacing, touch } from '@/design-system/tokens';

type BootstrapState = 'loading' | 'ready' | 'error';

export function FoundationGate({ children }: PropsWithChildren) {
  const { t } = useTranslation();
  const [state, setState] = useState<BootstrapState>('loading');

  const initialize = useCallback(async () => {
    try {
      await getDatabase();
      setState('ready');
    } catch (error) {
      telemetry.captureError(error, 'foundation.database.bootstrap');
      setState('error');
    }
  }, []);

  const retry = () => {
    setState('loading');
    void initialize();
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        await getDatabase();
        if (active) setState('ready');
      } catch (error) {
        telemetry.captureError(error, 'foundation.database.bootstrap');
        if (active) setState('error');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (state === 'ready') return children;

  return (
    <View style={styles.container}>
      {state === 'loading' ? (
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
            <Text style={styles.statusText}>{t('foundation.starting')}</Text>
          </View>
        </MotionView>
      ) : (
        <MotionView delay={0} duration={240} style={styles.errorCard}>
          <View style={styles.errorIconTile}>
            <IconBrickOpsLogo size={36} color="#DC2626" />
          </View>
          <Text style={styles.errorTitle}>{t('foundation.startFailed')}</Text>
          <Text style={styles.errorBody}>{t('foundation.startFailedBody')}</Text>
          <PressableMotion
            accessibilityRole="button"
            onPress={retry}
            style={styles.button}
          >
            <Text style={styles.buttonLabel}>{t('common.retry')}</Text>
          </PressableMotion>
        </MotionView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: '#F8F9FA',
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
  button: {
    minHeight: touch.minimum,
    minWidth: 140,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    marginTop: 8,
  },
  buttonLabel: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
