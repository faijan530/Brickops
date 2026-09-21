import { useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  BarChart3,
  Bell,
  Building2,
  ChevronRight,
  Globe,
  Layers,
  LogOut,
  RefreshCw,
  ShieldCheck,
  User,
} from 'lucide-react-native';
import { useAppStore } from '@/core/state/app-store';
import { useAuthAccessStore } from '@/core/auth/access-state';
import { DEFAULT_LOCALE, LOCALE_OPTIONS } from '@/core/i18n/locale-registry';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickConfirmModal } from '@/design-system/components/BrickConfirmModal';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { MoreHeaderIllustration } from '@/design-system/components/BrickIcons';
import { logoutCurrentAccount } from '@/modules/auth/logout';

export default function MoreScreen() {
  const { t } = useTranslation();
  const user = useAuthAccessStore((state) => state.user);
  const isOwner = user?.role?.name === 'Owner';
  const locale = useAppStore((state) => state.locale) ?? DEFAULT_LOCALE;
  const currentLanguageLabel = LOCALE_OPTIONS.find((opt) => opt.code === locale)?.nativeName ?? 'English';

  const sync = useAppStore((state) => state.sync);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const unsynced = sync.pending + sync.needsAttention;

  const performLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    await logoutCurrentAccount();
    setShowLogoutModal(false);
    router.replace('/login');
  };

  const openLogoutConfirm = () => {
    setShowLogoutModal(true);
  };

  return (
    <Screen style={styles.screenSafeArea} contentStyle={styles.screenContent}>
      {/* 1. Mint Screen Header */}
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
        {/* Section 1: System & Preferences */}
        <MotionView delay={30} duration={240} translateY={6}>
          <Text style={styles.sectionHeaderTitle}>PREFERENCES & SYSTEM</Text>
          <View style={styles.navCard}>
            <PressableMotion
              scaleOnPress={0.98}
              style={styles.navRow}
              onPress={() => router.push('/notifications')}
              accessibilityRole="button"
              accessibilityLabel="Notifications"
            >
              <View style={[styles.iconTile, styles.blueTile]}>
                <Bell size={20} color="#1473E6" />
              </View>
              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>Notifications</Text>
                <Text style={styles.rowSub}>Unread updates, alerts & important activity</Text>
              </View>
              <ChevronRight size={18} color="#94A3B8" />
            </PressableMotion>

            <View style={styles.divider} />
            {/* Language Selection Row */}
            <PressableMotion
              scaleOnPress={0.98}
              style={styles.navRow}
              onPress={() => router.push('/language')}
              accessibilityRole="button"
              accessibilityLabel={`Language, ${currentLanguageLabel}`}
            >
              <View style={[styles.iconTile, styles.slateTile]}>
                <Globe size={20} color="#475569" />
              </View>
              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>{t('language.title', { defaultValue: 'Language' })}</Text>
                <Text style={styles.rowSub}>App display language</Text>
              </View>
              <View style={styles.languageBadge}>
                <Text style={styles.languageBadgeText}>{currentLanguageLabel}</Text>
              </View>
              <ChevronRight size={18} color="#94A3B8" />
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
                <RefreshCw size={20} color="#07833F" />
              </View>
              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>{t('syncCenter.title', { defaultValue: 'Sync status' })}</Text>
                <Text style={styles.rowSub}>Offline queue & cloud sync</Text>
              </View>
              <View style={[styles.countBadge, unsynced > 0 && styles.countBadgeWarning]}>
                <Text style={[styles.countText, unsynced > 0 && styles.countTextWarning]}>
                  {unsynced > 0 ? `${unsynced} Pending` : 'Synced'}
                </Text>
              </View>
              <ChevronRight size={18} color="#94A3B8" />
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
                <Building2 size={20} color="#07833F" />
              </View>
              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>{t('management.activePlant', { defaultValue: 'Active plant' })}</Text>
                <Text style={styles.rowSub}>Switch or view plant details</Text>
              </View>
              <ChevronRight size={18} color="#94A3B8" />
            </PressableMotion>
          </View>
        </MotionView>

        {/* Section 2: Management & Insights */}
        <MotionView delay={60} duration={240} translateY={6}>
          <Text style={styles.sectionHeaderTitle}>MANAGEMENT & INSIGHTS</Text>
          <View style={styles.navCard}>
            {isOwner ? (
              <>
                <PressableMotion
                  scaleOnPress={0.98}
                  style={styles.navRow}
                  onPress={() => router.push('/business-profile')}
                  accessibilityRole="button"
                  accessibilityLabel="Business profile"
                >
                  <View style={[styles.iconTile, styles.orangeTile]}>
                    <Building2 size={20} color="#F97316" />
                  </View>
                  <View style={styles.rowContent}>
                    <Text style={styles.rowTitle}>Business profile</Text>
                    <Text style={styles.rowSub}>Identity, contact, GST & timezone</Text>
                  </View>
                  <ChevronRight size={18} color="#94A3B8" />
                </PressableMotion>
                <View style={styles.divider} />

                <PressableMotion
                  scaleOnPress={0.98}
                  style={styles.navRow}
                  onPress={() => router.push('/control')}
                  accessibilityRole="button"
                  accessibilityLabel="Owner Control"
                >
                  <View style={[styles.iconTile, styles.mintTile]}>
                    <Building2 size={20} color="#07833F" />
                  </View>
                  <View style={styles.rowContent}>
                    <Text style={styles.rowTitle}>Owner Control</Text>
                    <Text style={styles.rowSub}>Multi-plant monitoring & responsibility</Text>
                  </View>
                  <ChevronRight size={18} color="#94A3B8" />
                </PressableMotion>
                <View style={styles.divider} />
              </>
            ) : null}

            {/* Masters Row */}
            <PressableMotion
              scaleOnPress={0.98}
              style={styles.navRow}
              onPress={() => router.push('/masters')}
              accessibilityRole="button"
              accessibilityLabel={t('management.masters')}
            >
              <View style={[styles.iconTile, styles.blueTile]}>
                <Layers size={20} color="#1473E6" />
              </View>
              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>{t('management.masters', { defaultValue: 'Masters' })}</Text>
                <Text style={styles.rowSub}>Bricks, units, materials, expenses</Text>
              </View>
              <ChevronRight size={18} color="#94A3B8" />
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
                <BarChart3 size={20} color="#F97316" />
              </View>
              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>{t('reports.title', { defaultValue: 'Reports' })}</Text>
                <Text style={styles.rowSub}>Sales, production, cashflow & profitability</Text>
              </View>
              <ChevronRight size={18} color="#94A3B8" />
            </PressableMotion>
          </View>
        </MotionView>

        {/* Section 3: Account & Red Danger Logout */}
        <MotionView delay={90} duration={240} translateY={6}>
          <Text style={styles.sectionHeaderTitle}>ACCOUNT & SESSION</Text>
          <View style={styles.accountCard}>
            <View style={styles.accountHeaderRow}>
              <View style={styles.avatarTile}>
                <User size={20} color="#4F46E5" />
              </View>
              <View style={styles.accountTextCol}>
                <View style={styles.accountTitleRow}>
                  <Text style={styles.accountHeading}>{t('auth.account', { defaultValue: 'Account' })}</Text>
                  <View style={styles.activeBadge}>
                    <ShieldCheck size={11} color="#07833F" style={{ marginRight: 3 }} />
                    <Text style={styles.activeBadgeText}>Signed In</Text>
                  </View>
                </View>
                <Text style={styles.accountBody}>
                  {t('auth.accountSignOutDesc', {
                    defaultValue: 'Sign out from this phone. Confirmed offline records are never silently deleted.',
                  })}
                </Text>
              </View>
            </View>

            <PressableMotion
              scaleOnPress={0.98}
              onPress={() => router.push('/sessions')}
              style={styles.sessionManagementRow}
              accessibilityRole="button"
              accessibilityLabel="Sessions and devices"
            >
              <View style={[styles.iconTile, styles.slateTile]}>
                <ShieldCheck size={20} color="#475569" />
              </View>
              <View style={styles.rowContent}>
                <Text style={styles.rowTitle}>Sessions & devices</Text>
                <Text style={styles.rowSub}>Review and sign out other devices</Text>
              </View>
              <ChevronRight size={18} color="#94A3B8" />
            </PressableMotion>

            {/* Red Danger Logout CTA Button */}
            <PressableMotion
              scaleOnPress={0.97}
              onPress={openLogoutConfirm}
              disabled={loggingOut}
              accessibilityRole="button"
              accessibilityLabel={loggingOut ? t('auth.loggingOut') : t('auth.logout')}
              style={[
                styles.logoutDangerButton,
                loggingOut && styles.logoutButtonDisabled,
              ]}
            >
              <LogOut size={18} color="#FFFFFF" strokeWidth={2.2} />
              <Text style={styles.logoutButtonText}>
                {loggingOut ? t('auth.loggingOut', { defaultValue: 'Signing out...' }) : t('auth.logout', { defaultValue: 'Logout' })}
              </Text>
            </PressableMotion>
          </View>
        </MotionView>
      </View>

      {/* Enterprise SaaS Logout Confirmation Modal */}
      <BrickConfirmModal
        visible={showLogoutModal}
        onClose={() => setShowLogoutModal(false)}
        onConfirm={performLogout}
        title={t('auth.logoutConfirmTitle', { defaultValue: 'Sign Out of BrickOps?' })}
        subtitle="Active Session & Offline Protection"
        variant="danger"
        icon={<LogOut size={22} color="#E11D48" strokeWidth={2.2} />}
        confirmText={t('auth.logout', { defaultValue: 'Sign Out' })}
        confirmIcon={<LogOut size={16} color="#FFFFFF" strokeWidth={2.2} />}
        cancelText={t('common.cancel', { defaultValue: 'Stay Signed In' })}
        loading={loggingOut}
        highlightBadge={unsynced > 0 ? `${unsynced} Unsynced Records` : 'Safe to Sign Out'}
        highlightLabel="Plant Device Status"
        highlightRows={[
          {
            label: 'Current Session',
            value: 'Plant Manager / Operator',
          },
          {
            label: 'Offline Data State',
            value: unsynced > 0 ? `${unsynced} pending sync` : '100% Synchronized',
            color: unsynced > 0 ? '#D97706' : '#07833F',
          },
        ]}
        noticeText={
          unsynced > 0
            ? t('syncCenter.logoutPendingBody', {
                count: unsynced,
                defaultValue: `You have ${unsynced} unsynced change(s). Offline records are preserved, but syncing before signout is strongly recommended.`,
              })
            : t('auth.accountSignOutDesc', {
                defaultValue: 'Your plant records and confirmed offline vouchers will remain securely preserved on this phone.',
              })
        }
        noticeType={unsynced > 0 ? 'warning' : 'security'}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8FAFC',
    flexGrow: 1,
    gap: 0,
    paddingBottom: 96,
  },
  bodyContainer: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 24,
    gap: 18,
  },
  sectionHeaderTitle: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 8,
    marginLeft: 4,
  },
  navCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1.5,
    paddingHorizontal: 16,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 12,
  },
  iconTile: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mintTile: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#D1FAE5',
  },
  blueTile: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  orangeTile: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FFEDD5',
  },
  slateTile: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rowContent: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    color: '#0F172A',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  rowSub: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '500',
  },
  languageBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginRight: 4,
  },
  languageBadgeText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
  },
  countBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    marginRight: 4,
  },
  countBadgeWarning: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  countText: {
    color: '#07833F',
    fontSize: 12,
    fontWeight: '700',
  },
  countTextWarning: {
    color: '#D97706',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginLeft: 54,
  },
  accountCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1.5,
    padding: 16,
    gap: 14,
  },
  accountHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  avatarTile: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#E0E7FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountTextCol: {
    flex: 1,
    gap: 3,
  },
  accountTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  accountHeading: {
    color: '#0F172A',
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  activeBadgeText: {
    color: '#07833F',
    fontSize: 10.5,
    fontWeight: '700',
  },
  accountBody: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '400',
  },
  sessionManagementRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  logoutDangerButton: {
    backgroundColor: '#E11D48',
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#E11D48',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 2,
  },
  logoutButtonDisabled: {
    opacity: 0.6,
  },
  logoutButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
});
