import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronRight,
  Filter,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Shield,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import {
  ShimmerProvider,
  SkeletonBox,
} from '@/design-system/components/BrickSkeleton';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { PeopleHeaderIllustration } from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { staffApi, type Staff } from './api';

type StatusFilterTab = 'ALL' | 'ACTIVE' | 'INACTIVE';

export function StaffListScreen() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const activePlantId = useAppStore((s) => s.activePlantId);

  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState<StatusFilterTab>('ALL');
  const [selectedRoleId, setSelectedRoleId] = useState<string>('ALL');
  const [selectedPlantId, setSelectedPlantId] = useState<string>('ALL');
  const [refreshing, setRefreshing] = useState(false);

  // Status toggle confirmation modal state
  const [toggleTarget, setToggleTarget] = useState<Staff | null>(null);

  // 1. Fetch Staff List
  const staffQuery = useQuery({
    queryKey: ['staff', 'list'],
    queryFn: () => staffApi.list({ pageSize: 200 }),
  });

  // 2. Fetch Roles
  const rolesQuery = useQuery({
    queryKey: ['staff', 'roles'],
    queryFn: staffApi.roles,
  });

  // 3. Fetch Plants
  const plantsQuery = useQuery({
    queryKey: ['staff', 'plants'],
    queryFn: staffApi.plants,
  });

  // Status toggle mutation
  const toggleMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'INACTIVE' }) =>
      staffApi.toggleStatus(id, status),
    onSuccess: async () => {
      setToggleTarget(null);
      await qc.invalidateQueries({ queryKey: ['staff'] });
      await qc.invalidateQueries({ queryKey: ['cashiers'] });
    },
    onError: (err: any) => {
      const msg = err?.message || 'Failed to update staff status.';
      Alert.alert('Status Update Failed', msg);
    },
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['staff'] }),
        qc.invalidateQueries({ queryKey: ['management', 'staff'] }),
      ]);
    } catch {
      // Graceful fallback
    } finally {
      setTimeout(() => setRefreshing(false), 400);
    }
  }, [qc]);

  const rawStaffList = staffQuery.data?.rows ?? [];
  const rolesList = rolesQuery.data ?? [];
  const plantsList = plantsQuery.data ?? [];

  // Metrics computation
  const stats = useMemo(() => {
    let total = rawStaffList.length;
    let active = 0;
    let cashiers = 0;
    let multiPlant = 0;

    rawStaffList.forEach((s) => {
      if (s.status === 'ACTIVE') active++;
      if (s.cashiersUser?.some((c) => c.isActive)) cashiers++;
      if ((s.memberships?.length ?? 0) > 1) multiPlant++;
    });

    return { total, active, cashiers, multiPlant };
  }, [rawStaffList]);

  // Filtered staff list
  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();

    return rawStaffList.filter((s) => {
      // 1. Search filter
      if (q) {
        const nameMatch = s.fullName?.toLowerCase().includes(q);
        const mobileMatch = s.mobile?.includes(q);
        const emailMatch = s.email?.toLowerCase().includes(q);
        const roleMatch = s.role?.name?.toLowerCase().includes(q);
        if (!nameMatch && !mobileMatch && !emailMatch && !roleMatch) {
          return false;
        }
      }

      // 2. Status Tab Filter
      if (statusTab === 'ACTIVE' && s.status !== 'ACTIVE') return false;
      if (statusTab === 'INACTIVE' && s.status !== 'INACTIVE') return false;

      // 3. Role Filter
      if (selectedRoleId !== 'ALL' && s.role?.id !== selectedRoleId) return false;

      // 4. Plant Filter
      if (selectedPlantId !== 'ALL') {
        const hasPlant = s.memberships?.some((m) => m.plant.id === selectedPlantId);
        if (!hasPlant) return false;
      }

      return true;
    });
  }, [rawStaffList, search, statusTab, selectedRoleId, selectedPlantId]);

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

  const confirmToggleStatus = () => {
    if (!toggleTarget) return;
    const nextStatus = toggleTarget.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    toggleMutation.mutate({ id: toggleTarget.id, status: nextStatus });
  };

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

  // Render Header Component containing Header, Action Bar, KPI cards, Search, Filter Tabs & Directory Header
  const renderListHeader = () => (
    <View style={s.listHeaderWrapper}>
      {/* 1. Mint Branded Header */}
      <BrickScreenHeader
        title={t('management.staff', { defaultValue: 'Staff' })}
        subtitle="Team members, roles & plant access control"
        illustration={<PeopleHeaderIllustration width={120} height={96} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      {/* 2. Top Action Bar with "+ Add Staff" */}
      <View style={s.actionRow}>
        <View style={s.titleBadgeGroup}>
          <Text style={s.sectionMainTitle}>
            {t('management.staffDirectory', { defaultValue: 'Team Directory' })}
          </Text>
          <View style={s.countBadge}>
            <Text style={s.countBadgeText}>{stats.total}</Text>
          </View>
        </View>

        <PressableMotion
          scaleOnPress={0.96}
          style={s.addStaffBtn}
          onPress={() => router.push('/staff/new' as any)}
          accessibilityRole="button"
          accessibilityLabel="Add Staff Member"
        >
          <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
          <Text style={s.addStaffBtnText}>
            {t('management.addStaff', { defaultValue: 'Add Staff' })}
          </Text>
        </PressableMotion>
      </View>

      {/* 3. Sleek Compact 2x2 Metric Tiles */}
      <MotionView delay={30} duration={240} translateY={4}>
        <View style={s.metricGrid}>
          {/* Card 1: Total Staff */}
          <View style={[s.metricCard, s.metricCardTotal]}>
            <View style={s.metricHeaderRow}>
              <View style={[s.metricIconBadge, { backgroundColor: '#F1F5F9' }]}>
                <Users size={16} color="#334155" strokeWidth={2.2} />
              </View>
              <Text style={s.metricLabel}>Total Staff</Text>
            </View>
            <View style={s.metricValueRow}>
              <Text style={[s.metricValue, { color: '#0F172A' }]}>{stats.total}</Text>
              <Text style={s.metricSub}>profiles</Text>
            </View>
          </View>

          {/* Card 2: Active Members */}
          <View style={[s.metricCard, s.metricCardActive]}>
            <View style={s.metricHeaderRow}>
              <View style={[s.metricIconBadge, { backgroundColor: '#E8F8F0' }]}>
                <UserCheck size={16} color="#0D8A58" strokeWidth={2.2} />
              </View>
              <Text style={s.metricLabel}>Active</Text>
            </View>
            <View style={s.metricValueRow}>
              <Text style={[s.metricValue, { color: '#0D8A58' }]}>{stats.active}</Text>
              <Text style={s.metricSub}>enabled</Text>
            </View>
          </View>

          {/* Card 3: Cashiers */}
          <View style={[s.metricCard, s.metricCardCashier]}>
            <View style={s.metricHeaderRow}>
              <View style={[s.metricIconBadge, { backgroundColor: '#EFF6FF' }]}>
                <Wallet size={16} color="#2563EB" strokeWidth={2.2} />
              </View>
              <Text style={s.metricLabel}>Cashiers</Text>
            </View>
            <View style={s.metricValueRow}>
              <Text style={[s.metricValue, { color: '#2563EB' }]}>{stats.cashiers}</Text>
              <Text style={s.metricSub}>registers</Text>
            </View>
          </View>

          {/* Card 4: Multi-Plant */}
          <View style={[s.metricCard, s.metricCardMulti]}>
            <View style={s.metricHeaderRow}>
              <View style={[s.metricIconBadge, { backgroundColor: '#F5F3FF' }]}>
                <Building2 size={16} color="#7C3AED" strokeWidth={2.2} />
              </View>
              <Text style={s.metricLabel}>Multi-Plant</Text>
            </View>
            <View style={s.metricValueRow}>
              <Text style={[s.metricValue, { color: '#7C3AED' }]}>{stats.multiPlant}</Text>
              <Text style={s.metricSub}>assigned</Text>
            </View>
          </View>
        </View>
      </MotionView>

      {/* 4. Search Bar with Lucide Icons */}
      <MotionView delay={50} duration={240} translateY={4}>
        <View style={s.searchContainer}>
          <Search size={16} color="#94A3B8" strokeWidth={2.2} />
          <TextInput
            style={s.searchInput}
            placeholder={t('common.searchStaff', {
              defaultValue: 'Search by name, mobile, email, role...',
            })}
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {search.length > 0 && (
            <Pressable
              onPress={() => setSearch('')}
              hitSlop={8}
              style={s.clearSearchBtn}
            >
              <X size={14} color="#94A3B8" strokeWidth={2.5} />
            </Pressable>
          )}
        </View>
      </MotionView>

      {/* 5. Status Filter Tabs */}
      <View style={s.statusTabsWrapper}>
        <Pressable
          style={[s.statusTab, statusTab === 'ALL' && s.statusTabActive]}
          onPress={() => setStatusTab('ALL')}
        >
          <Text
            style={[
              s.statusTabText,
              statusTab === 'ALL' && s.statusTabTextActive,
            ]}
          >
            All ({stats.total})
          </Text>
        </Pressable>

        <Pressable
          style={[s.statusTab, statusTab === 'ACTIVE' && s.statusTabActive]}
          onPress={() => setStatusTab('ACTIVE')}
        >
          <Text
            style={[
              s.statusTabText,
              statusTab === 'ACTIVE' && s.statusTabTextActive,
            ]}
          >
            Active ({stats.active})
          </Text>
        </Pressable>

        <Pressable
          style={[s.statusTab, statusTab === 'INACTIVE' && s.statusTabActive]}
          onPress={() => setStatusTab('INACTIVE')}
        >
          <Text
            style={[
              s.statusTabText,
              statusTab === 'INACTIVE' && s.statusTabTextActive,
            ]}
          >
            Inactive ({stats.total - stats.active})
          </Text>
        </Pressable>
      </View>

      {/* 6. Role Filter Chips Bar */}
      {rolesList.length > 0 && (
        <View style={s.filterChipsSection}>
          <View style={s.filterHeaderRow}>
            <Filter size={12} color="#64748B" strokeWidth={2.2} />
            <Text style={s.filterSectionLabel}>Filter by Role</Text>
          </View>
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={[{ id: 'ALL', name: 'All Roles' }, ...rolesList]}
            keyExtractor={(item) => item.id}
            contentContainerStyle={s.filterChipsList}
            renderItem={({ item }) => {
              const isSelected = selectedRoleId === item.id;
              return (
                <Pressable
                  style={[s.filterChip, isSelected && s.filterChipSelected]}
                  onPress={() => setSelectedRoleId(item.id)}
                >
                  <Text
                    style={[
                      s.filterChipText,
                      isSelected && s.filterChipTextSelected,
                    ]}
                  >
                    {item.name}
                  </Text>
                </Pressable>
              );
            }}
          />
        </View>
      )}

      {/* Directory Section Header */}
      <View style={s.directoryHeader}>
        <Text style={s.directoryTitle}>
          {filteredStaff.length === stats.total
            ? 'Team Members'
            : `Filtered Results (${filteredStaff.length})`}
        </Text>
        {(search || statusTab !== 'ALL' || selectedRoleId !== 'ALL' || selectedPlantId !== 'ALL') && (
          <Pressable
            style={s.resetFilterBtn}
            onPress={() => {
              setSearch('');
              setStatusTab('ALL');
              setSelectedRoleId('ALL');
              setSelectedPlantId('ALL');
            }}
          >
            <RotateCcw size={12} color="#0D8A58" strokeWidth={2.2} />
            <Text style={s.resetFilterText}>Reset</Text>
          </Pressable>
        )}
      </View>
    </View>
  );

  const renderStaffCard = ({ item: staff }: { item: Staff }) => {
    const isActive = staff.status === 'ACTIVE';
    const roleStyle = getRoleStyle(staff.role?.name || '');
    const activeCashiers = (staff.cashiersUser ?? []).filter((c) => c.isActive);

    return (
      <MotionView delay={30} duration={200} translateY={4}>
        <PressableMotion
          scaleOnPress={0.985}
          style={[s.staffCard, !isActive && s.staffCardInactive]}
          onPress={() => router.push(`/staff/${staff.id}` as any)}
          accessibilityRole="button"
          accessibilityLabel={`${staff.fullName}, ${staff.role?.name || 'Staff'}`}
        >
          {/* Top Row: Avatar, Name, Role & Status Pill */}
          <View style={s.cardTopRow}>
            {/* Avatar with Initials */}
            <View style={[s.avatarCircle, { backgroundColor: roleStyle.initialBg }]}>
              <Text style={s.avatarText}>{getInitials(staff.fullName)}</Text>
            </View>

            {/* Name and Role info */}
            <View style={s.staffIdentityCol}>
              <View style={s.nameBadgeRow}>
                <Text style={s.staffFullName} numberOfLines={1}>
                  {staff.fullName}
                </Text>
              </View>

              <View style={s.roleAndPhoneRow}>
                <View
                  style={[
                    s.roleBadge,
                    {
                      backgroundColor: roleStyle.bg,
                      borderColor: roleStyle.border,
                    },
                  ]}
                >
                  <Text style={[s.roleBadgeText, { color: roleStyle.text }]}>
                    {staff.role?.name || 'Staff'}
                  </Text>
                </View>
                <Text style={s.dotSeparator}>·</Text>
                <View style={s.phoneRowInline}>
                  <Phone size={11} color="#64748B" strokeWidth={2.2} />
                  <Text style={s.mobileText}>{staff.mobile}</Text>
                </View>
              </View>
            </View>

            {/* Status Pill Button (Tap to toggle) */}
            <Pressable
              style={[
                s.statusTogglePill,
                isActive ? s.statusPillActive : s.statusPillInactive,
              ]}
              onPress={() => setToggleTarget(staff)}
              hitSlop={6}
            >
              <View
                style={[
                  s.statusIndicatorDot,
                  { backgroundColor: isActive ? '#0D8A58' : '#94A3B8' },
                ]}
              />
              <Text
                style={[
                  s.statusToggleText,
                  isActive ? s.statusTextActive : s.statusTextInactive,
                ]}
              >
                {isActive ? 'ACTIVE' : 'INACTIVE'}
              </Text>
            </Pressable>
          </View>

          {/* Email if available */}
          {staff.email ? (
            <View style={s.emailRow}>
              <Mail size={12} color="#64748B" strokeWidth={2.2} />
              <Text style={s.emailText} numberOfLines={1}>
                {staff.email}
              </Text>
            </View>
          ) : null}

          {/* Plant memberships tags & Cashier status */}
          <View style={s.tagsContainer}>
            {/* Assigned Plants */}
            {(staff.memberships ?? []).length > 0 ? (
              staff.memberships.map((m) => (
                <View key={m.plant.id} style={s.plantTag}>
                  <MapPin size={11} color="#0D8A58" strokeWidth={2.2} />
                  <Text style={s.plantTagText} numberOfLines={1}>
                    {m.plant.name}
                  </Text>
                </View>
              ))
            ) : (
              <View style={s.noPlantTag}>
                <Text style={s.noPlantTagText}>No plant assigned</Text>
              </View>
            )}

            {/* Cashier Badge if active */}
            {activeCashiers.length > 0 && (
              <View style={s.cashierTag}>
                <Wallet size={11} color="#0D8A58" strokeWidth={2.2} />
                <Text style={s.cashierTagText}>
                  Cashier ({activeCashiers.length})
                </Text>
              </View>
            )}
          </View>

          {/* Card Footer: Quick Actions (Call, WhatsApp, View Details) */}
          <View style={s.cardFooterRow}>
            <View style={s.quickActionsLeft}>
              <Pressable
                style={s.quickActionBtn}
                onPress={() => handlePhoneCall(staff.mobile)}
                hitSlop={6}
              >
                <Phone size={12} color="#0D8A58" strokeWidth={2.2} />
                <Text style={s.quickActionBtnText}>Call</Text>
              </Pressable>

              <Pressable
                style={s.quickActionBtn}
                onPress={() => handleWhatsApp(staff.mobile, staff.fullName)}
                hitSlop={6}
              >
                <MessageCircle size={12} color="#0D8A58" strokeWidth={2.2} />
                <Text style={s.quickActionBtnText}>WhatsApp</Text>
              </Pressable>
            </View>

            <View style={s.cardFooterRight}>
              <Text style={s.viewDetailsText}>Manage</Text>
              <ChevronRight size={14} color="#0D8A58" strokeWidth={2.5} />
            </View>
          </View>
        </PressableMotion>
      </MotionView>
    );
  };

  const renderEmptyState = () => (
    <View style={s.emptyContainer}>
      <View style={s.emptyIconCircle}>
        <Users size={32} color="#0D8A58" strokeWidth={2.2} />
      </View>
      <Text style={s.emptyTitle}>
        {search || statusTab !== 'ALL' || selectedRoleId !== 'ALL'
          ? 'No matching staff members'
          : 'No staff members added yet'}
      </Text>
      <Text style={s.emptySubtitle}>
        {search || statusTab !== 'ALL' || selectedRoleId !== 'ALL'
          ? 'Try adjusting your search criteria or resetting filters.'
          : 'Add staff members to assign operational roles, plant permissions, and cashier accounts.'}
      </Text>

      <PressableMotion
        scaleOnPress={0.96}
        style={s.emptyAddBtn}
        onPress={() => router.push('/staff/new' as any)}
      >
        <Plus size={16} color="#FFFFFF" strokeWidth={2.5} />
        <Text style={s.emptyAddBtnText}>Add Staff Member</Text>
      </PressableMotion>
    </View>
  );

  return (
    <View style={s.outerContainer}>
      <Screen
        scroll={false}
        style={s.screenSafeArea}
        contentStyle={s.screenContent}
      >
        {staffQuery.isLoading ? (
          <View style={{ flex: 1 }}>
            {renderListHeader()}
            <ShimmerProvider>
              <View style={s.skeletonList}>
                <SkeletonBox width="100%" height={110} borderRadius={16} />
                <SkeletonBox width="100%" height={110} borderRadius={16} />
                <SkeletonBox width="100%" height={110} borderRadius={16} />
              </View>
            </ShimmerProvider>
          </View>
        ) : staffQuery.isError ? (
          <View style={{ flex: 1 }}>
            {renderListHeader()}
            <View style={s.errorContainer}>
              <AlertCircle size={32} color="#DC2626" strokeWidth={2.2} />
              <Text style={s.errorTitle}>Could not load staff members</Text>
              <Text style={s.errorDesc}>
                {staffQuery.error instanceof Error
                  ? staffQuery.error.message
                  : 'An error occurred while fetching staff directory.'}
              </Text>
              <PressableMotion
                scaleOnPress={0.96}
                style={s.retryBtn}
                onPress={() => void staffQuery.refetch()}
              >
                <Text style={s.retryBtnText}>Retry</Text>
              </PressableMotion>
            </View>
          </View>
        ) : (
          <FlatList
            data={filteredStaff}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={renderListHeader}
            renderItem={renderStaffCard}
            ListEmptyComponent={renderEmptyState}
            contentContainerStyle={s.flatListContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
                tintColor="#0D8A58"
                colors={['#0D8A58']}
              />
            }
          />
        )}

        {/* 7. Status Toggle Confirmation Modal */}
        <Modal
          visible={Boolean(toggleTarget)}
          transparent
          animationType="fade"
          onRequestClose={() => setToggleTarget(null)}
        >
          <View style={s.modalBackdrop}>
            <View style={s.modalCard}>
              <View
                style={[
                  s.modalIconCircle,
                  toggleTarget?.status === 'ACTIVE'
                    ? { backgroundColor: '#FEE2E2' }
                    : { backgroundColor: '#DCFCE7' },
                ]}
              >
                {toggleTarget?.status === 'ACTIVE' ? (
                  <AlertCircle size={26} color="#DC2626" strokeWidth={2.2} />
                ) : (
                  <CheckCircle2 size={26} color="#0D8A58" strokeWidth={2.2} />
                )}
              </View>

              <Text style={s.modalTitle}>
                {toggleTarget?.status === 'ACTIVE'
                  ? `Deactivate ${toggleTarget?.fullName}?`
                  : `Activate ${toggleTarget?.fullName}?`}
              </Text>

              <Text style={s.modalBody}>
                {toggleTarget?.status === 'ACTIVE'
                  ? 'Deactivating this staff member will immediately revoke active login sessions and deactivate linked cashier accounts.'
                  : 'Activating this staff member will allow them to log in and perform assigned role duties across assigned plants.'}
              </Text>

              <View style={s.modalBtnRow}>
                <Pressable
                  style={s.modalCancelBtn}
                  onPress={() => setToggleTarget(null)}
                  disabled={toggleMutation.isPending}
                >
                  <Text style={s.modalCancelBtnText}>Cancel</Text>
                </Pressable>

                <Pressable
                  style={[
                    s.modalConfirmBtn,
                    toggleTarget?.status === 'ACTIVE'
                      ? { backgroundColor: '#DC2626' }
                      : { backgroundColor: '#0D8A58' },
                  ]}
                  onPress={confirmToggleStatus}
                  disabled={toggleMutation.isPending}
                >
                  <Text style={s.modalConfirmBtnText}>
                    {toggleMutation.isPending
                      ? 'Updating...'
                      : toggleTarget?.status === 'ACTIVE'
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
    paddingBottom: 40,
  },
  flatListContent: {
    paddingBottom: 60,
  },
  listHeaderWrapper: {
    backgroundColor: '#F8FAFC',
    paddingBottom: 6,
  },

  /* Action Row */
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 10,
  },
  titleBadgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionMainTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  countBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  addStaffBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0D8A58',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 2,
  },
  addStaffBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },

  /* Compact 2x2 Metric Grid */
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 12,
    gap: 8,
  },
  metricCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
    justifyContent: 'space-between',
  },
  metricCardTotal: {
    borderLeftWidth: 3,
    borderLeftColor: '#475569',
  },
  metricCardActive: {
    borderLeftWidth: 3,
    borderLeftColor: '#0D8A58',
  },
  metricCardCashier: {
    borderLeftWidth: 3,
    borderLeftColor: '#2563EB',
  },
  metricCardMulti: {
    borderLeftWidth: 3,
    borderLeftColor: '#7C3AED',
  },
  metricHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metricIconBadge: {
    width: 26,
    height: 26,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: -0.1,
  },
  metricValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginTop: 4,
  },
  metricValue: {
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  metricSub: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '500',
  },

  /* Search */
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    marginHorizontal: 20,
    paddingHorizontal: 12,
    height: 42,
    marginBottom: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#0F172A',
    paddingVertical: 0,
  },
  clearSearchBtn: {
    padding: 4,
  },

  /* Status Filter Tabs */
  statusTabsWrapper: {
    flexDirection: 'row',
    marginHorizontal: 20,
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    padding: 2.5,
    gap: 2.5,
    marginBottom: 10,
  },
  statusTab: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  statusTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  statusTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  statusTabTextActive: {
    color: '#0D8A58',
    fontWeight: '800',
  },

  /* Filter Chips */
  filterChipsSection: {
    marginHorizontal: 20,
    marginBottom: 8,
  },
  filterHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  filterSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  filterChipsList: {
    gap: 6,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  filterChipSelected: {
    backgroundColor: '#E8F8F0',
    borderColor: '#0D8A58',
  },
  filterChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  filterChipTextSelected: {
    color: '#0D8A58',
    fontWeight: '800',
  },

  /* Directory Header */
  directoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 4,
  },
  directoryTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  resetFilterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  resetFilterText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0D8A58',
  },

  /* Staff Card */
  staffCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginBottom: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 13,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  staffCardInactive: {
    opacity: 0.78,
    backgroundColor: '#F8FAFC',
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  staffIdentityCol: {
    flex: 1,
  },
  nameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  staffFullName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  roleAndPhoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  roleBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 5,
    borderWidth: 1,
  },
  roleBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  dotSeparator: {
    fontSize: 11,
    color: '#94A3B8',
  },
  phoneRowInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  mobileText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },

  /* Status Toggle Pill */
  statusTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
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
  statusIndicatorDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  statusToggleText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  statusTextActive: {
    color: '#0D8A58',
  },
  statusTextInactive: {
    color: '#64748B',
  },

  /* Email Row */
  emailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 7,
    paddingLeft: 54,
  },
  emailText: {
    fontSize: 11.5,
    color: '#64748B',
  },

  /* Tags */
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  plantTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  plantTagText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#334155',
  },
  noPlantTag: {
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FFEDD5',
  },
  noPlantTagText: {
    fontSize: 10.5,
    color: '#EA580C',
    fontStyle: 'italic',
  },
  cashierTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    backgroundColor: '#E8F8F0',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  cashierTagText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#0D8A58',
  },

  /* Card Footer */
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  quickActionsLeft: {
    flexDirection: 'row',
    gap: 6,
  },
  quickActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 7,
  },
  quickActionBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D8A58',
  },
  cardFooterRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewDetailsText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0D8A58',
  },

  /* Skeleton */
  skeletonList: {
    paddingHorizontal: 20,
    gap: 10,
    marginTop: 10,
  },

  /* Empty State */
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
    paddingVertical: 40,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0D8A58',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 16,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 2,
  },
  emptyAddBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },

  /* Error State */
  errorContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
    paddingVertical: 36,
  },
  errorTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#DC2626',
    marginTop: 10,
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
