import { useState } from 'react';
import { router } from 'expo-router';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/core/state/app-store';
import { DEFAULT_LOCALE, LOCALE_OPTIONS } from '@/core/i18n/locale-registry';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconBarChart,
  IconChevronRight,
  IconFactory,
  IconGlobe,
  IconLayers,
  IconLogout,
  IconSync,
  IconUser,
  MoreHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { logoutCurrentAccount } from '@/modules/auth/logout';

export default function MoreScreen() {
  const { t } = useTranslation();
  const locale = useAppStore((state) => state.locale) ?? DEFAULT_LOCALE;
  const currentLanguageLabel = LOCALE_OPTIONS.find((opt) => opt.code === locale)?.nativeName ?? 'English';

  const sync = useAppStore((state) => state.sync);
  const [loggingOut, setLoggingOut] = useState(false);
  const unsynced = sync.pending + sync.needsAttention;

  const performLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    await logoutCurrentAccount();
    router.replace('/login');
  };

  const logout = () => {
    if (unsynced === 0) {
      void performLogout();
      return;
    }
    Alert.alert(
      t('syncCenter.logoutPendingTitle'),
      t('syncCenter.logoutPendingBody', { count: unsynced }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('syncCenter.syncBeforeLogout'), onPress: () => router.push('/sync-status') },
        { text: t('syncCenter.logoutAnyway'), style: 'destructive', onPress: () => void performLogout() },
      ]
    );
  };

  return (
    <Screen style={styles.screenSafeArea} contentStyle={styles.screenContent}>
      {/* 1. Reusable Mint Screen Header */}
      <BrickScreenHeader
        title={t('navigation.more', { defaultValue: 'More' })}
        subtitle={t('navigation.moreSubtitle', {
          defaultValue: 'Manage app settings, language,\nplant masters and sync.',
        })}
        illustration={<MoreHeaderIllustration width={128} height={102} />}
        delay={0}
      />

      {/* 2. Main Body Content */}
      <View style={styles.bodyContainer}>
        <MotionView delay={40} duration={260} translateY={8}>
          {/* Main Navigation Card */}
          <View style={styles.navCard}>
            {/* Language Selection Row */}
            <PressableMotion
              scaleOnPress={0.98}
              style={styles.navRow}
              onPress={() => router.push('/language')}
              accessibilityRole="button"
              accessibilityLabel={`Language, ${currentLanguageLabel}`}
            >
              <View style={[styles.iconTile, styles.slateTile]}>
                <IconGlobe size={22} color="#475569" />
              </View>
              <View style={styles.labelWithBadge}>
                <Text style={styles.rowLabel}>{t('language.title', { defaultValue: 'Language' })}</Text>
                <View style={styles.languageBadge}>
                  <Text style={styles.languageBadgeText}>{currentLanguageLabel}</Text>
                </View>
              </View>
              <IconChevronRight size={18} color="#07833F" />
            </PressableMotion>

            <View style={styles.divider} />

            {/* Sync Status Row */}
            <PressableMotion
              scaleOnPress={0.98}
              style={styles.navRow}
              onPress={() => router.push('/sync-status')}
              accessibilityRole="button"
              accessibilityLabel={`${t('syncCenter.title')}, ${unsynced}`}
            >
              <View style={[styles.iconTile, styles.mintTile]}>
                <IconSync size={22} color="#07833F" />
              </View>
              <View style={styles.labelWithBadge}>
                <Text style={styles.rowLabel}>{t('syncCenter.title')}</Text>
                <View style={styles.countBadge}>
                  <Text style={styles.countText}>{unsynced}</Text>
                </View>
              </View>
              <IconChevronRight size={18} color="#07833F" />
            </PressableMotion>

            <View style={styles.divider} />

            {/* Active Plant Row */}
            <PressableMotion
              scaleOnPress={0.98}
              style={styles.navRow}
              onPress={() => router.push('/plant-context')}
              accessibilityRole="button"
              accessibilityLabel={t('management.activePlant')}
            >
              <View style={[styles.iconTile, styles.mintTile]}>
                <IconFactory size={22} color="#07833F" />
              </View>
              <Text style={styles.rowLabelOnly}>{t('management.activePlant')}</Text>
              <IconChevronRight size={18} color="#07833F" />
            </PressableMotion>

            <View style={styles.divider} />

            {/* Masters Row */}
            <PressableMotion
              scaleOnPress={0.98}
              style={styles.navRow}
              onPress={() => router.push('/masters')}
              accessibilityRole="button"
              accessibilityLabel={t('management.masters')}
            >
              <View style={[styles.iconTile, styles.blueTile]}>
                <IconLayers size={22} color="#1473E6" />
              </View>
              <Text style={styles.rowLabelOnly}>{t('management.masters')}</Text>
              <IconChevronRight size={18} color="#07833F" />
            </PressableMotion>

            <View style={styles.divider} />

            {/* Reports Row */}
            <PressableMotion
              scaleOnPress={0.98}
              style={styles.navRow}
              onPress={() => router.push('/reports')}
              accessibilityRole="button"
              accessibilityLabel={t('reports.title')}
            >
              <View style={[styles.iconTile, styles.orangeTile]}>
                <IconBarChart size={22} color="#F97316" />
              </View>
              <Text style={styles.rowLabelOnly}>{t('reports.title')}</Text>
              <IconChevronRight size={18} color="#07833F" />
            </PressableMotion>
          </View>

          {/* Account & Logout Card */}
          <View style={styles.accountCard}>
            <View style={styles.accountHeaderRow}>
              <View style={[styles.iconTile, styles.mintTile]}>
                <IconUser size={22} color="#07833F" />
              </View>
              <View style={styles.accountTextCol}>
                <Text style={styles.accountHeading}>{t('auth.account', { defaultValue: 'Account' })}</Text>
                <Text style={styles.accountBody}>
                  {t('auth.accountSignOutDesc', {
                    defaultValue: 'Sign out from this phone. Confirmed offline records are never silently deleted.',
                  })}
                </Text>
              </View>
            </View>

            <Pressable
              onPress={logout}
              disabled={loggingOut}
              accessibilityRole="button"
              accessibilityLabel={loggingOut ? t('auth.loggingOut') : t('auth.logout')}
              style={({ pressed }) => [
                styles.logoutButton,
                pressed && !loggingOut && styles.logoutButtonPressed,
                loggingOut && styles.logoutButtonDisabled,
              ]}
            >
              <IconLogout size={22} color="#FFFFFF" />
              <Text style={styles.logoutButtonText}>
                {loggingOut ? t('auth.loggingOut') : t('auth.logout')}
              </Text>
            </Pressable>
          </View>
        </MotionView>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8F9FA',
    flexGrow: 1,
    gap: 0,
    paddingBottom: 88,
  },
  bodyContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    flexGrow: 1,
  },
  languageBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  languageBadgeText: {
    color: '#334155',
    fontSize: 14,
    fontWeight: '600',
  },
  navCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.04)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.04,
    shadowRadius: 16,
    elevation: 2,
    paddingHorizontal: 18,
    marginBottom: 20,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 76,
  },
  iconTile: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mintTile: {
    backgroundColor: '#ECFDF5',
  },
  blueTile: {
    backgroundColor: '#EFF6FF',
  },
  orangeTile: {
    backgroundColor: '#FFF7ED',
  },
  slateTile: {
    backgroundColor: '#F1F5F9',
  },
  labelWithBadge: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 16,
    gap: 12,
  },
  rowLabelOnly: {
    flex: 1,
    marginLeft: 16,
    color: '#07152F',
    fontSize: 17,
    fontWeight: '700',
  },
  rowLabel: {
    color: '#07152F',
    fontSize: 17,
    fontWeight: '700',
  },
  countBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 14,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    color: '#07833F',
    fontSize: 15,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(100, 116, 139, 0.10)',
    marginLeft: 64,
  },
  accountCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.04)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.04,
    shadowRadius: 16,
    elevation: 2,
    padding: 20,
  },
  accountHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  accountTextCol: {
    flex: 1,
    marginLeft: 16,
  },
  accountHeading: {
    color: '#07152F',
    fontSize: 19,
    fontWeight: '700',
    marginBottom: 4,
  },
  accountBody: {
    color: '#64748B',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
  },
  logoutButton: {
    backgroundColor: '#07833F',
    height: 56,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 18,
  },
  logoutButtonPressed: {
    backgroundColor: '#066B33',
  },
  logoutButtonDisabled: {
    opacity: 0.6,
  },
  logoutButtonText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
});
