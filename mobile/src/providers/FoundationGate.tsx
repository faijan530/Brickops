import { type PropsWithChildren, useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getDatabase } from '@/core/storage/database';
import { telemetry } from '@/core/telemetry/telemetry';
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
        <>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.title}>{t('foundation.starting')}</Text>
        </>
      ) : (
        <>
          <Text style={styles.title}>{t('foundation.startFailed')}</Text>
          <Text style={styles.body}>{t('foundation.startFailedBody')}</Text>
          <Pressable accessibilityRole="button" onPress={retry} style={styles.button}>
            <Text style={styles.buttonLabel}>{t('common.retry')}</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.background, gap: spacing.md },
  title: { color: colors.text, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  body: { color: colors.textMuted, fontSize: 15, lineHeight: 22, textAlign: 'center' },
  button: { minHeight: touch.minimum, minWidth: 120, paddingHorizontal: spacing.lg, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  buttonLabel: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' }
});
