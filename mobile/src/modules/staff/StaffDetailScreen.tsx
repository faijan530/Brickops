import React, { useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronRight,
  Edit3,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Power,
  Shield,
  ShieldAlert,
  Wallet,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import {
  ShimmerProvider,
  SkeletonBox,
} from '@/design-system/components/BrickSkeleton';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { PeopleHeaderIllustration } from '@/design-system/components/BrickIcons';
import { staffApi } from './api';

export function StaffDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();

  const [statusModalVisible, setStatusModalVisible] = useState(false);

  const staffQuery = useQuery({
    queryKey: ['staff', 'detail', id],
    queryFn: () => staffApi.get(id!),
    enabled: Boolean(id),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ status }: { status: 'ACTIVE' | 'INACTIVE' }) =>
      staffApi.toggleStatus(id!, status),
    onSuccess: async () => {
      setStatusModalVisible(false);
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['staff'] }),
        qc.invalidateQueries({ queryKey: ['cashiers'] }),
      ]);
    },
    onError: (err: any) => {
      const msg = err?.message || 'Failed to update staff status.';
      Alert.alert('Status Update Failed', msg);
    },
  });

  const staff = staffQuery.data;
  const isActive = staff?.status === 'ACTIVE';

  const getRoleStyle = (roleName: string) => {
    const name = roleName?.toLowerCase() || '';
    if (name.includes('owner')) {
      return { bg: '#F5F3FF', text: '#7C3AED', border: '#DDD6FE', initialBg: '#7C3AED' };
    }
    if (name.includes('manager')) {
      return { bg: '#EFF6FF', text: '#2563EB', border: '#BFDBFE', initialBg: '#2563EB' };
    }
    if (name.includes('cashier')) {
      return { bg: '#E8F8F0', text: '#0D8A58', border: '#A7F3D0', initialBg: '#0D8A58' };
    }
    if (name.includes('account')) {
      return { bg: '#FFF7ED', text: '#EA580C', border: '#FED7AA', initialBg: '#EA580C' };
    }
    return { bg: '#F1F5F9', text: '#475569', border: '#CBD5E1', initialBg: '#64748B' };
  };

  const getInitials = (name?: string) => {
    if (!name || !name.trim()) return 'ST';
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'ST';
    if (parts.length === 1) return (parts[0] ?? 'ST').substring(0, 2).toUpperCase();
    const first = parts[0]?.[0] ?? '';
    const last = parts[parts.length - 1]?.[0] ?? '';
    return (first + last).toUpperCase() || 'ST';
  };

  const handlePhoneCall = (mobile: string) => {
    if (!mobile) return;
    void Linking.openURL(`tel:${mobile}`);
  };

  const handleWhatsApp = (mobile: string, name: string) => {
    if (!mobile) return;
    const cleanMobile = mobile.replace(/[^0-9]/g, '');
    const phoneWithCode = cleanMobile.length === 10 ? `91${cleanMobile}` : cleanMobile;
    const url = `https://wa.me/${phoneWithCode}?text=${encodeURIComponent(
      `Hello ${name}, regarding BrickOps operations:`
    )}`;
    void Linking.openURL(url);
  };

  const handleEmail = (email: string) => {
    if (!email) return;
    void Linking.openURL(`mailto:${email}`);
  };

  const roleStyle = getRoleStyle(staff?.role?.name || '');
  const activeCashiers = (staff?.cashiersUser ?? []).filter((c) => c.isActive);

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Branded Screen Header */}
        <BrickScreenHeader
          title={staff?.fullName || t('management.staff', { defaultValue: 'Staff Profile' })}
          subtitle={
            staff?.role?.name
              ? `${staff.role.name} · ${staff.mobile}`
              : 'Team member account & plant access'
          }
          illustration={<PeopleHeaderIllustration width={120} height={96} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <ScrollView
          style={s.scrollView}
          contentContainerStyle={s.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {staffQuery.isLoading ? (
            <ShimmerProvider>
              <View style={s.skeletonStack}>
                <SkeletonBox width="100%" height={160} borderRadius={18} />
                <SkeletonBox width="100%" height={100} borderRadius={16} />
                <SkeletonBox width="100%" height={120} borderRadius={16} />
                <SkeletonBox width="100%" height={120} borderRadius={16} />
              </View>
            </ShimmerProvider>
          ) : staffQuery.isError || !staff ? (
            <View style={s.errorCard}>
              <View style={s.errorIconCircle}>
                <ShieldAlert size={28} color="#DC2626" strokeWidth={2.2} />
              </View>
              <Text style={s.errorTitle}>Could not load staff member</Text>
              <Text style={s.errorDesc}>
                {staffQuery.error instanceof Error
                  ? staffQuery.error.message
                  : 'Staff member details could not be found or have been removed.'}
              </Text>
              <PressableMotion
                scaleOnPress={0.96}
                style={s.retryBtn}
                onPress={() => void staffQuery.refetch()}
              >
                <Text style={s.retryBtnText}>Retry</Text>
              </PressableMotion>
            </View>
          ) : (
            <>
              {/* 2. Hero Profile Card */}
              <MotionView delay={30} duration={240} translateY={4}>
                <View style={s.profileCard}>
                  <View style={s.profileTopRow}>
                    <View
                      style={[
                        s.avatarLarge,
                        { backgroundColor: roleStyle.initialBg },
                      ]}
                    >
                      <Text style={s.avatarLargeText}>
                        {getInitials(staff.fullName)}
                      </Text>
                    </View>

                    <View style={s.profileInfoCol}>
                      <Text style={s.profileName}>{staff.fullName}</Text>
                      <View style={s.badgeRow}>
                        <View
                          style={[
                            s.roleBadge,
                            {
                              backgroundColor: roleStyle.bg,
                              borderColor: roleStyle.border,
                            },
                          ]}
                        >
                          <Text
                            style={[s.roleBadgeText, { color: roleStyle.text }]}
                          >
                            {staff.role?.name || 'Staff'}
                          </Text>
                        </View>

                        <Pressable
                          style={[
                            s.statusPill,
                            isActive ? s.statusPillActive : s.statusPillInactive,
                          ]}
                          onPress={() => setStatusModalVisible(true)}
                        >
                          <View
                            style={[
                              s.statusDot,
                              { backgroundColor: isActive ? '#0D8A58' : '#94A3B8' },
                            ]}
                          />
                          <Text
                            style={[
                              s.statusText,
                              isActive ? s.statusTextActive : s.statusTextInactive,
                            ]}
                          >
                            {isActive ? 'ACTIVE' : 'INACTIVE'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>

                  {/* Quick Action Shortcuts with Lucide Icons */}
                  <View style={s.quickActionGrid}>
                    <PressableMotion
                      scaleOnPress={0.96}
                      style={s.quickActionTile}
                      onPress={() => handlePhoneCall(staff.mobile)}
                    >
                      <Phone size={16} color="#0D8A58" strokeWidth={2.2} />
                      <Text style={s.quickActionLabel}>Call</Text>
                    </PressableMotion>

                    <PressableMotion
                      scaleOnPress={0.96}
                      style={s.quickActionTile}
                      onPress={() => handleWhatsApp(staff.mobile, staff.fullName)}
                    >
                      <MessageCircle size={16} color="#0D8A58" strokeWidth={2.2} />
                      <Text style={s.quickActionLabel}>WhatsApp</Text>
                    </PressableMotion>

                    <PressableMotion
                      scaleOnPress={0.96}
                      style={s.quickActionTile}
                      onPress={() => router.push(`/staff/${staff.id}/edit` as any)}
                    >
                      <Edit3 size={16} color="#2563EB" strokeWidth={2.2} />
                      <Text style={s.quickActionLabel}>Edit</Text>
                    </PressableMotion>

                    <PressableMotion
                      scaleOnPress={0.96}
                      style={[s.quickActionTile, !isActive && s.quickActionTileActivate]}
                      onPress={() => setStatusModalVisible(true)}
                    >
                      <Power
                        size={16}
                        color={isActive ? '#DC2626' : '#0D8A58'}
                        strokeWidth={2.2}
                      />
                      <Text
                        style={[
                          s.quickActionLabel,
                          { color: isActive ? '#DC2626' : '#0D8A58' },
                        ]}
                      >
                        {isActive ? 'Deactivate' : 'Activate'}
                      </Text>
                    </PressableMotion>
                  </View>
                </View>
              </MotionView>

              {/* 3. Contact & Communication Card */}
              <MotionView delay={50} duration={240} translateY={4}>
                <View style={s.sectionCard}>
                  <View style={s.sectionHeader}>
                    <Text style={s.sectionTitle}>Contact Information</Text>
                  </View>

                  <View style={s.infoRow}>
                    <View style={s.infoIconWrap}>
                      <Phone size={15} color="#0D8A58" strokeWidth={2.2} />
                    </View>
                    <View style={s.infoTextCol}>
                      <Text style={s.infoLabel}>Mobile Number</Text>
                      <Text style={s.infoValue}>{staff.mobile}</Text>
                    </View>
                    <Pressable
                      style={s.rowActionBtn}
                      onPress={() => handlePhoneCall(staff.mobile)}
                    >
                      <Phone size={12} color="#0D8A58" strokeWidth={2.2} />
                      <Text style={s.rowActionBtnText}>Call</Text>
                    </Pressable>
                  </View>

                  <View style={s.divider} />

                  <View style={s.infoRow}>
                    <View style={s.infoIconWrap}>
                      <Mail size={15} color="#2563EB" strokeWidth={2.2} />
                    </View>
                    <View style={s.infoTextCol}>
                      <Text style={s.infoLabel}>Email Address</Text>
                      <Text style={s.infoValue}>
                        {staff.email || 'Not provided'}
                      </Text>
                    </View>
                    {staff.email ? (
                      <Pressable
                        style={s.rowActionBtn}
                        onPress={() => handleEmail(staff.email!)}
                      >
                        <Mail size={12} color="#0D8A58" strokeWidth={2.2} />
                        <Text style={s.rowActionBtnText}>Email</Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              </MotionView>

              {/* 4. Plant Access & Memberships Card */}
              <MotionView delay={70} duration={240} translateY={4}>
                <View style={s.sectionCard}>
                  <View style={s.sectionHeader}>
                    <View style={s.sectionTitleGroup}>
                      <Building2 size={16} color="#0D8A58" strokeWidth={2.2} />
                      <Text style={s.sectionTitle}>Assigned Brick Plants</Text>
                    </View>
                    <View style={s.sectionBadge}>
                      <Text style={s.sectionBadgeText}>
                        {(staff.memberships ?? []).length} Plants
                      </Text>
                    </View>
                  </View>

                  {(staff.memberships ?? []).length === 0 ? (
                    <View style={s.emptyPlantBox}>
                      <Text style={s.emptyPlantText}>
                        No plants currently assigned to this staff member.
                      </Text>
                    </View>
                  ) : (
                    <View style={s.plantList}>
                      {staff.memberships.map((m) => (
                        <View key={m.plant.id} style={s.plantItemRow}>
                          <View style={s.plantIconBox}>
                            <Building2 size={16} color="#0D8A58" strokeWidth={2.2} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={s.plantName}>{m.plant.name}</Text>
                            <Text style={s.plantAccessSub}>
                              Full operational access
                            </Text>
                          </View>
                          <View style={s.plantActivePill}>
                            <CheckCircle2 size={11} color="#0D8A58" strokeWidth={2.5} />
                            <Text style={s.plantActivePillText}>Assigned</Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              </MotionView>

              {/* 5. Cashier Accounts & Accountability */}
              <MotionView delay={90} duration={240} translateY={4}>
                <View style={s.sectionCard}>
                  <View style={s.sectionHeader}>
                    <View style={s.sectionTitleGroup}>
                      <Wallet size={16} color="#2563EB" strokeWidth={2.2} />
                      <Text style={s.sectionTitle}>Cashier Accountability</Text>
                    </View>
                  </View>

                  {activeCashiers.length > 0 ? (
                    <View style={s.cashierList}>
                      {activeCashiers.map((c) => (
                        <View key={c.id} style={s.cashierItemRow}>
                          <View style={s.cashierIconBox}>
                            <Wallet size={16} color="#0D8A58" strokeWidth={2.2} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={s.cashierPlantName}>
                              {c.plant?.name || 'Assigned Plant Cashier'}
                            </Text>
                            <Text style={s.cashierStatusSub}>
                              Active Cashier Account
                            </Text>
                          </View>
                          <PressableMotion
                            scaleOnPress={0.96}
                            style={s.cashierViewBtn}
                            onPress={() => router.push('/cashiers' as any)}
                          >
                            <Text style={s.cashierViewBtnText}>View Register</Text>
                          </PressableMotion>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <View style={s.noCashierBox}>
                      <Text style={s.noCashierTitle}>No Active Cashier Account</Text>
                      <Text style={s.noCashierSub}>
                        This staff member is not currently assigned as an active cashier.
                      </Text>
                    </View>
                  )}
                </View>
              </MotionView>

              {/* 6. Role & Security Audit Card */}
              <MotionView delay={110} duration={240} translateY={4}>
                <View style={s.sectionCard}>
                  <View style={s.sectionHeader}>
                    <View style={s.sectionTitleGroup}>
                      <Shield size={16} color="#7C3AED" strokeWidth={2.2} />
                      <Text style={s.sectionTitle}>Role & System Audit</Text>
                    </View>
                  </View>

                  <View style={s.auditRow}>
                    <Text style={s.auditLabel}>Assigned Role</Text>
                    <Text style={s.auditValue}>{staff.role?.name || 'Staff'}</Text>
                  </View>

                  <View style={s.auditRow}>
                    <Text style={s.auditLabel}>Account Status</Text>
                    <Text
                      style={[
                        s.auditValue,
                        { color: isActive ? '#0D8A58' : '#DC2626' },
                      ]}
                    >
                      {isActive ? 'Active (Ready)' : 'Inactive (Suspended)'}
                    </Text>
                  </View>

                  <View style={s.auditRow}>
                    <Text style={s.auditLabel}>Staff User ID</Text>
                    <Text style={[s.auditValue, { fontFamily: 'monospace', fontSize: 11 }]}>
                      {staff.id}
                    </Text>
                  </View>
                </View>
              </MotionView>

              {/* 7. Bottom Primary Edit Action Button */}
              <View style={s.bottomBtnContainer}>
                <PressableMotion
                  scaleOnPress={0.97}
                  style={s.primaryEditBtn}
                  onPress={() => router.push(`/staff/${staff.id}/edit` as any)}
                >
                  <Edit3 size={16} color="#FFFFFF" strokeWidth={2.2} />
                  <Text style={s.primaryEditBtnText}>Edit Staff Details</Text>
                  <ChevronRight size={16} color="#FFFFFF" strokeWidth={2.5} />
                </PressableMotion>
              </View>
            </>
          )}
        </ScrollView>

        {/* 8. Status Change Modal */}
        <Modal
          visible={statusModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setStatusModalVisible(false)}
        >
          <View style={s.modalBackdrop}>
            <View style={s.modalCard}>
              <View
                style={[
                  s.modalIconCircle,
                  isActive
                    ? { backgroundColor: '#FEE2E2' }
                    : { backgroundColor: '#DCFCE7' },
                ]}
              >
                {isActive ? (
                  <AlertCircle size={26} color="#DC2626" strokeWidth={2.2} />
                ) : (
                  <CheckCircle2 size={26} color="#0D8A58" strokeWidth={2.2} />
                )}
              </View>

              <Text style={s.modalTitle}>
                {isActive
                  ? `Deactivate ${staff?.fullName}?`
                  : `Activate ${staff?.fullName}?`}
              </Text>

              <Text style={s.modalBody}>
                {isActive
                  ? 'Deactivating this staff member will immediately revoke active login sessions and deactivate linked cashier accounts.'
                  : 'Activating this staff member will restore their operational permissions and plant access.'}
              </Text>

              <View style={s.modalBtnRow}>
                <Pressable
                  style={s.modalCancelBtn}
                  onPress={() => setStatusModalVisible(false)}
                  disabled={toggleMutation.isPending}
                >
                  <Text style={s.modalCancelBtnText}>Cancel</Text>
                </Pressable>

                <Pressable
                  style={[
                    s.modalConfirmBtn,
                    isActive
                      ? { backgroundColor: '#DC2626' }
                      : { backgroundColor: '#0D8A58' },
                  ]}
                  onPress={() =>
                    toggleMutation.mutate({
                      status: isActive ? 'INACTIVE' : 'ACTIVE',
                    })
                  }
                  disabled={toggleMutation.isPending}
                >
                  <Text style={s.modalConfirmBtnText}>
                    {toggleMutation.isPending
                      ? 'Updating...'
                      : isActive
                      ? 'Deactivate'
                      : 'Activate'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </Screen>
    </View>
  );
}

const s = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8FAFC',
    flexGrow: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 60,
    gap: 12,
  },

  /* Profile Card */
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarLarge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLargeText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  profileInfoCol: {
    flex: 1,
  },
  profileName: {
    fontSize: 17.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 5,
  },
  roleBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 5,
    borderWidth: 1,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 10,
    borderWidth: 1,
  },
  statusPillActive: {
    backgroundColor: '#E8F8F0',
    borderColor: '#A7F3D0',
  },
  statusPillInactive: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '800',
  },
  statusTextActive: {
    color: '#0D8A58',
  },
  statusTextInactive: {
    color: '#64748B',
  },

  /* Quick Actions Grid */
  quickActionGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  quickActionTile: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingVertical: 9,
    gap: 3,
  },
  quickActionTileActivate: {
    borderColor: '#A7F3D0',
    backgroundColor: '#E8F8F0',
  },
  quickActionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },

  /* Section Cards */
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sectionBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sectionBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748B',
  },

  /* Contact Info Rows */
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 3,
  },
  infoIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoTextCol: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 10.5,
    color: '#94A3B8',
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 13,
    color: '#0F172A',
    fontWeight: '700',
    marginTop: 1,
  },
  rowActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E8F8F0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  rowActionBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D8A58',
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 6,
  },

  /* Plant List */
  plantList: {
    gap: 6,
  },
  plantItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  plantIconBox: {
    width: 30,
    height: 30,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  plantName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  plantAccessSub: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 1,
  },
  plantActivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#E8F8F0',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 5,
  },
  plantActivePillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0D8A58',
  },
  emptyPlantBox: {
    padding: 14,
    alignItems: 'center',
    backgroundColor: '#FFF7ED',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  emptyPlantText: {
    fontSize: 12,
    color: '#EA580C',
    textAlign: 'center',
  },

  /* Cashier Section */
  cashierList: {
    gap: 6,
  },
  cashierItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#E8F8F0',
    borderRadius: 10,
    padding: 9,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  cashierIconBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashierPlantName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0D8A58',
  },
  cashierStatusSub: {
    fontSize: 10.5,
    color: '#047857',
    marginTop: 1,
  },
  cashierViewBtn: {
    backgroundColor: '#0D8A58',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
  },
  cashierViewBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  noCashierBox: {
    padding: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  noCashierTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
  },
  noCashierSub: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },

  /* Audit Section */
  auditRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
  },
  auditLabel: {
    fontSize: 12,
    color: '#64748B',
  },
  auditValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
  },

  /* Bottom CTA */
  bottomBtnContainer: {
    marginTop: 6,
  },
  primaryEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0D8A58',
    paddingVertical: 13,
    borderRadius: 12,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 3,
  },
  primaryEditBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Skeleton Stack */
  skeletonStack: {
    gap: 12,
  },

  /* Error Card */
  errorCard: {
    alignItems: 'center',
    padding: 26,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  errorIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  errorTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#DC2626',
  },
  errorDesc: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
  },
  retryBtn: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 14,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },

  /* Modal */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 22,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 6,
  },
  modalIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  modalBody: {
    fontSize: 13,
    color: '#475569',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
    width: '100%',
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  modalCancelBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#475569',
  },
  modalConfirmBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalConfirmBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
