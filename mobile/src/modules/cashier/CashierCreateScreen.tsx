import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react-native';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickBrandFooter } from '@/design-system/components/BrickBrandFooter';
import { BrickConfirmModal } from '@/design-system/components/BrickConfirmModal';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import {
  AccountsHeaderIllustration,
  IconCashierCard,
  IconCheck,
  IconPlus,
  IconShieldAlert,
  IconUser,
  IconWallet,
} from '@/design-system/components/BrickIcons';
import { cashierApi } from './api';

export function CashierCreateScreen() {
  const { t } = useTranslation();
  const plantId = useAppStore((s) => s.activePlantId);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
  const qc = useQueryClient();

  const { data: eligibleUsers = [], isLoading: usersLoading } = useQuery({
    queryKey: ['cashier-users', plantId],
    queryFn: () => cashierApi.users(plantId ?? undefined),
    enabled: Boolean(plantId),
  });

  const { data: existingCashiers = [], isLoading: cashiersLoading } = useQuery({
    queryKey: ['cashiers', plantId],
    queryFn: () => cashierApi.list(plantId ?? undefined),
    enabled: Boolean(plantId),
  });

  const [userId, setUserId] = useState('');
  const [opening, setOpening] = useState('0');
  const [msg, setMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [staffSearch, setStaffSearch] = useState('');
  const [successModalVisible, setSuccessModalVisible] = useState(false);

  const selectedUser = useMemo(
    () => eligibleUsers.find((u) => u.id === userId),
    [eligibleUsers, userId]
  );

  const filteredEligibleUsers = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    if (!q) return eligibleUsers;
    return eligibleUsers.filter(
      (u) =>
        u.fullName?.toLowerCase().includes(q) ||
        u.mobile?.toLowerCase().includes(q) ||
        u.roleName?.toLowerCase().includes(q)
    );
  }, [eligibleUsers, staffSearch]);

  const save = async () => {
    setMsg(null);
    if (!plantId) {
      setMsg(t('cashier.noPlantSelected', { defaultValue: 'Please select an active plant first.' }));
      return;
    }
    if (!userId) {
      setMsg(t('cashier.selectStaffRequired', { defaultValue: 'Please select a staff member.' }));
      return;
    }
    const openingNum = Number(opening);
    if (Number.isNaN(openingNum) || openingNum < 0) {
      setMsg(t('cashier.validation', { defaultValue: 'Opening balance must be 0 or a positive number.' }));
      return;
    }

    setSubmitting(true);
    try {
      await cashierApi.create({
        userId,
        plantId,
        openingBalance: openingNum,
        isActive: true,
      });
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['cashiers'] }),
        qc.invalidateQueries({ queryKey: ['cashier-users'] }),
      ]);
      setSuccessModalVisible(true);
    } catch (err: any) {
      const errorText =
        err?.message?.includes('CASHIER_DUPLICATE') || err?.message?.includes('duplicate')
          ? t('cashier.duplicateError', {
              defaultValue: 'A cashier record already exists for this staff member at this plant.',
            })
          : t('cashier.saveFailed', {
              defaultValue: 'Cashier account could not be created. Please try again.',
            });
      setMsg(errorText);
    } finally {
      setSubmitting(false);
    }
  };

  const isLoadingAll = usersLoading || cashiersLoading;
  const isAllConfigured = !isLoadingAll && eligibleUsers.length === 0;

  return (
    <Screen
      scroll={false}
      style={styles.screenSafeArea}
      contentStyle={styles.screenContent}
    >
      {/* 1. Mint Header */}
      <BrickScreenHeader
        title={t('cashier.add', { defaultValue: 'Add cashier' })}
        subtitle={t('cashier.addSubtitle', {
          defaultValue: 'Assign a staff member & configure opening cash',
        })}
        illustration={<AccountsHeaderIllustration width={108} height={98} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      {/* 2. Main Form Body */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.bodyContainer}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Error Message Banner */}
          {msg ? (
            <MotionView delay={0} duration={200} translateY={-4}>
              <View style={styles.msgBanner}>
                <IconShieldAlert size={18} color="#DC2626" />
                <Text style={styles.msgText}>{msg}</Text>
              </View>
            </MotionView>
          ) : null}

          {/* If All Staff Members Already Have Cashier Accounts */}
          {isAllConfigured ? (
            <MotionView delay={30} duration={260} translateY={6}>
              <View style={styles.allConfiguredCard}>
                <View style={styles.allConfiguredHeader}>
                  <View style={styles.allConfiguredIconWrap}>
                    <CheckCircle2 size={24} color="#0D8A58" strokeWidth={2.2} />
                  </View>
                  <View style={styles.allConfiguredHeaderMeta}>
                    <Text style={styles.allConfiguredTitle}>
                      {t('cashier.allAssignedTitle', {
                        defaultValue: 'All Staff Members Configured',
                      })}
                    </Text>
                    <Text style={styles.allConfiguredSub}>
                      {t('cashier.allAssignedSub', {
                        defaultValue:
                          'Every active team member in this plant already has an active cashier account.',
                      })}
                    </Text>
                  </View>
                </View>

                {/* Existing Cashiers in this plant (Top 4) */}
                {existingCashiers.length > 0 && (
                  <View style={styles.existingCashiersBox}>
                    <View style={styles.existingCashiersHead}>
                      <Users size={14} color="#047857" />
                      <Text style={styles.existingCashiersHeadText}>
                        {t('cashier.activeCashiersCount', {
                          defaultValue:
                            existingCashiers.length > 4
                              ? `Active Cashiers in Plant (Top 4 of ${existingCashiers.length})`
                              : `Active Cashiers in Plant (${existingCashiers.length})`,
                        })}
                      </Text>
                    </View>
                    <View style={styles.existingCashiersList}>
                      {existingCashiers.slice(0, 4).map((c) => (
                        <View key={c.id} style={styles.cashierMiniCard}>
                          <View style={styles.cashierMiniAvatar}>
                            <Text style={styles.cashierMiniAvatarText}>
                              {c.user?.fullName?.slice(0, 2).toUpperCase() || 'CA'}
                            </Text>
                          </View>
                          <View style={styles.cashierMiniMeta}>
                            <Text style={styles.cashierMiniName} numberOfLines={1}>
                              {c.user?.fullName || 'Cashier Staff'}
                            </Text>
                            <Text style={styles.cashierMiniPhone}>
                              {c.user?.mobile || 'No mobile'} · {c.plant?.name || 'Plant'}
                            </Text>
                          </View>
                          <View style={styles.cashierMiniBalanceBox}>
                            <Text style={styles.cashierMiniBalanceLabel}>Balance</Text>
                            <Text style={styles.cashierMiniBalanceValue}>
                              {formatCurrencyINR(Number(c.currentBalance || 0), locale)}
                            </Text>
                          </View>
                        </View>
                      ))}
                      {existingCashiers.length > 4 && (
                        <View style={styles.moreCashiersNote}>
                          <Text style={styles.moreCashiersText}>
                            +{existingCashiers.length - 4} more active cashiers in this plant
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                )}

                {/* Quick Actions */}
                <View style={styles.allConfiguredActions}>
                  <PressableMotion
                    style={styles.addStaffActionBtn}
                    scaleOnPress={0.98}
                    onPress={() => router.push('/staff/new')}
                  >
                    <UserPlus size={16} color="#FFFFFF" strokeWidth={2.2} />
                    <Text style={styles.addStaffActionBtnText}>
                      {t('staff.addNewStaff', { defaultValue: 'Add New Staff Member' })}
                    </Text>
                    <ArrowRight size={15} color="#FFFFFF" />
                  </PressableMotion>

                  <PressableMotion
                    style={styles.viewCashiersActionBtn}
                    scaleOnPress={0.98}
                    onPress={() => router.back()}
                  >
                    <Text style={styles.viewCashiersActionBtnText}>
                      {t('cashier.backToAccounts', { defaultValue: 'Back to Cashier Accounts' })}
                    </Text>
                  </PressableMotion>
                </View>
              </View>
            </MotionView>
          ) : (
            <>
              {/* Section 1: Staff Member Dropdown Selector */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionIconWrap}>
                    <IconUser size={15} color="#0D8A58" />
                  </View>
                  <View style={styles.sectionHeaderText}>
                    <Text style={styles.sectionTitle}>
                      {t('cashier.user', { defaultValue: 'Staff member' })}
                    </Text>
                    <Text style={styles.sectionSub}>
                      {t('cashier.selectStaffHelp', {
                        defaultValue: 'Choose an active team member at this plant',
                      })}
                    </Text>
                  </View>
                </View>

                {usersLoading ? (
                  <View style={styles.loadingUsers}>
                    <ActivityIndicator color="#0D8A58" size="small" />
                    <Text style={styles.loadingText}>
                      {t('common.loading', { defaultValue: 'Loading eligible staff...' })}
                    </Text>
                  </View>
                ) : (
                  <PressableMotion
                    style={[
                      styles.dropdownTriggerCard,
                      Boolean(selectedUser) && styles.dropdownTriggerCardActive,
                    ]}
                    scaleOnPress={0.98}
                    onPress={() => {
                      setStaffSearch('');
                      setShowStaffModal(true);
                    }}
                  >
                    <View style={styles.dropdownTriggerLeft}>
                      <View
                        style={[
                          styles.dropdownTriggerAvatar,
                          Boolean(selectedUser) && styles.dropdownTriggerAvatarActive,
                        ]}
                      >
                        {selectedUser ? (
                          <Text style={styles.dropdownTriggerAvatarText}>
                            {selectedUser.fullName?.slice(0, 2).toUpperCase() || 'ST'}
                          </Text>
                        ) : (
                          <IconUser size={18} color="#64748B" />
                        )}
                      </View>
                      <View style={styles.dropdownTriggerMeta}>
                        <Text
                          style={[
                            styles.dropdownTriggerTitle,
                            !selectedUser && styles.dropdownTriggerPlaceholder,
                          ]}
                          numberOfLines={1}
                        >
                          {selectedUser?.fullName ||
                            t('cashier.chooseStaffPlaceholder', {
                              defaultValue: 'Select active staff member...',
                            })}
                        </Text>
                        <Text style={styles.dropdownTriggerSubtitle} numberOfLines={1}>
                          {selectedUser
                            ? `${selectedUser.roleName} · ${selectedUser.mobile || 'No mobile'}`
                            : `${eligibleUsers.length} ${t('cashier.eligibleAvailable', {
                                defaultValue: 'eligible staff available',
                              })}`}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.dropdownChevronWrap}>
                      <ChevronDown size={18} color="#64748B" />
                    </View>
                  </PressableMotion>
                )}
              </View>

              {/* Section 2: Opening Cash Balance */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <View style={[styles.sectionIconWrap, { backgroundColor: '#F3E8FF' }]}>
                    <IconWallet size={15} color="#7C3AED" />
                  </View>
                  <View style={styles.sectionHeaderText}>
                    <Text style={styles.sectionTitle}>
                      {t('cashier.opening', { defaultValue: 'Opening cash' })}
                    </Text>
                    <Text style={styles.sectionSub}>
                      {t('cashier.openingHelp', {
                        defaultValue: 'Opening cash is posted once to the server Cashier ledger.',
                      })}
                    </Text>
                  </View>
                </View>

                {/* Currency Input Field */}
                <View style={styles.amountInputWrap}>
                  <Text style={styles.currencyPrefix}>₹</Text>
                  <TextInput
                    style={styles.amountInput}
                    value={opening}
                    onChangeText={setOpening}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                  />
                </View>

                {/* Quick Preset Buttons */}
                <View style={styles.presetButtonsRow}>
                  {['0', '5000', '10000', '25000', '50000'].map((val) => (
                    <PressableMotion
                      key={val}
                      style={[
                        styles.presetBtn,
                        opening === val && styles.presetBtnActive,
                      ]}
                      scaleOnPress={0.96}
                      onPress={() => setOpening(val)}
                    >
                      <Text
                        style={[
                          styles.presetBtnText,
                          opening === val && styles.presetBtnTextActive,
                        ]}
                      >
                        {val === '0' ? '₹0' : `₹${Number(val).toLocaleString('en-IN')}`}
                      </Text>
                    </PressableMotion>
                  ))}
                </View>
              </View>

              {/* Info Card */}
              <View style={styles.infoBox}>
                <IconCashierCard size={18} color="#0D8A58" />
                <Text style={styles.infoBoxText}>
                  {t('cashier.creationNote', {
                    defaultValue:
                      'Once created, this cashier can be linked to sales, payments, receipts, and cash handovers.',
                  })}
                </Text>
              </View>

              {/* Submit Action */}
              <PressableMotion
                style={[
                  styles.submitButton,
                  (!userId || submitting) && styles.submitButtonDisabled,
                ]}
                scaleOnPress={0.98}
                disabled={!userId || submitting}
                onPress={save}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <IconPlus size={18} color="#FFFFFF" />
                    <Text style={styles.submitButtonText}>
                      {t('cashier.createSubmit', { defaultValue: 'Create Cashier Account' })}
                    </Text>
                  </>
                )}
              </PressableMotion>
            </>
          )}

          <BrickBrandFooter delay={80} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* 3. Staff Member Dropdown Bottom Sheet Modal */}
      <Modal
        visible={showStaffModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowStaffModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
          style={styles.modalBackdrop}
        >
          <Pressable
            style={styles.modalDismissArea}
            onPress={() => setShowStaffModal(false)}
          />
          <View style={styles.bottomSheetContainer}>
            {/* Modal Drag Handle */}
            <View style={styles.dragHandleWrap}>
              <View style={styles.dragHandle} />
            </View>

            {/* Modal Header */}
            <View style={styles.modalHeaderRow}>
              <View style={styles.modalHeaderLeft}>
                <Text style={styles.modalTitle}>
                  {t('cashier.selectStaffMember', { defaultValue: 'Select Staff Member' })}
                </Text>
                <Text style={styles.modalSub}>
                  {t('cashier.selectStaffModalSub', {
                    defaultValue: 'Choose active team member for cashier role',
                  })}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                activeOpacity={0.7}
                onPress={() => setShowStaffModal(false)}
              >
                <X size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Search Bar */}
            <View style={styles.modalSearchWrap}>
              <Search size={16} color="#64748B" />
              <TextInput
                style={styles.modalSearchInput}
                placeholder={t('cashier.searchStaff', {
                  defaultValue: 'Search staff by name, phone, role...',
                })}
                placeholderTextColor="#94A3B8"
                value={staffSearch}
                onChangeText={setStaffSearch}
                autoCorrect={false}
                clearButtonMode="while-editing"
                autoFocus
              />
            </View>

            {/* Staff List */}
            <ScrollView
              style={styles.modalStaffList}
              contentContainerStyle={styles.modalStaffListContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {filteredEligibleUsers.length === 0 ? (
                <View style={styles.emptySearchBox}>
                  <Text style={styles.emptySearchTitle}>
                    {t('common.noMatches', { defaultValue: 'No staff members found' })}
                  </Text>
                  <Text style={styles.emptySearchSub}>
                    {t('cashier.noMatchesSub', {
                      defaultValue: 'Try changing your search terms or add a new staff member.',
                    })}
                  </Text>
                </View>
              ) : (
                filteredEligibleUsers.map((u) => {
                  const isSelected = u.id === userId;
                  const initials = u.fullName?.slice(0, 2).toUpperCase() || 'ST';
                  return (
                    <PressableMotion
                      key={u.id}
                      style={[
                        styles.modalStaffCard,
                        isSelected && styles.modalStaffCardSelected,
                      ]}
                      scaleOnPress={0.98}
                      onPress={() => {
                        setUserId(u.id);
                        setShowStaffModal(false);
                      }}
                    >
                      <View style={styles.modalStaffLeft}>
                        <View
                          style={[
                            styles.modalStaffAvatar,
                            isSelected && styles.modalStaffAvatarSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.modalStaffAvatarText,
                              isSelected && styles.modalStaffAvatarTextSelected,
                            ]}
                          >
                            {initials}
                          </Text>
                        </View>
                        <View style={styles.modalStaffMeta}>
                          <Text
                            style={[
                              styles.modalStaffName,
                              isSelected && styles.modalStaffNameSelected,
                            ]}
                          >
                            {u.fullName}
                          </Text>
                          <Text style={styles.modalStaffPhone}>
                            {u.mobile || t('common.noMobile', { defaultValue: 'No mobile' })}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.modalStaffRight}>
                        <View style={styles.roleTag}>
                          <Text style={styles.roleTagText}>{u.roleName}</Text>
                        </View>
                        <View
                          style={[
                            styles.radioCircle,
                            isSelected && styles.radioCircleSelected,
                          ]}
                        >
                          {isSelected && <IconCheck size={12} color="#FFFFFF" />}
                        </View>
                      </View>
                    </PressableMotion>
                  );
                })
              )}
            </ScrollView>

            {/* Modal Bottom: Quick Add Staff Action */}
            <View style={styles.modalFooterBox}>
              <PressableMotion
                style={styles.modalAddStaffBtn}
                scaleOnPress={0.98}
                onPress={() => {
                  setShowStaffModal(false);
                  router.push('/staff/new');
                }}
              >
                <UserPlus size={16} color="#0D8A58" />
                <Text style={styles.modalAddStaffBtnText}>
                  {t('staff.addNewStaff', { defaultValue: 'Add New Staff Member' })}
                </Text>
              </PressableMotion>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Success Modal */}
      <BrickConfirmModal
        visible={successModalVisible}
        onClose={() => {
          setSuccessModalVisible(false);
          router.back();
        }}
        onConfirm={() => {
          setSuccessModalVisible(false);
          router.back();
        }}
        title="Cashier Account Created"
        subtitle="Cash drawer desk active"
        message={`Cashier desk for ${selectedUser?.fullName || 'team member'} is now operational.`}
        variant="success"
        confirmText="Done"
        cancelable={false}
        highlightRows={[
          { label: 'Cashier Name', value: selectedUser?.fullName || 'Cashier' },
          { label: 'Role', value: selectedUser?.roleName || 'Cashier Desk' },
          {
            label: 'Opening Cash',
            value: formatCurrencyINR(Number(opening) || 0, locale),
          },
        ]}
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
    flex: 1,
  },
  bodyContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 40,
    gap: 14,
  },
  msgBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  msgText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#DC2626',
    lineHeight: 18,
  },

  // All Configured State
  allConfiguredCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    padding: 18,
    gap: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  allConfiguredHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  allConfiguredIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#E8F8F0',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  allConfiguredHeaderMeta: {
    flex: 1,
  },
  allConfiguredTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#065F46',
  },
  allConfiguredSub: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
    marginTop: 2,
  },
  existingCashiersBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#DCFCE7',
    padding: 14,
    gap: 10,
  },
  existingCashiersHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  existingCashiersHeadText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#047857',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  existingCashiersList: {
    gap: 8,
  },
  cashierMiniCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  cashierMiniAvatar: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cashierMiniAvatarText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0D8A58',
  },
  cashierMiniMeta: {
    flex: 1,
  },
  cashierMiniName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  cashierMiniPhone: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  cashierMiniBalanceBox: {
    alignItems: 'flex-end',
  },
  cashierMiniBalanceLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  cashierMiniBalanceValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0D8A58',
  },
  moreCashiersNote: {
    alignItems: 'center',
    paddingTop: 4,
  },
  moreCashiersText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#047857',
  },
  allConfiguredActions: {
    gap: 10,
    paddingTop: 4,
  },
  addStaffActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0D8A58',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 8,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  addStaffActionBtnText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  viewCashiersActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  viewCashiersActionBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },

  // Standard Form Cards
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sectionIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeaderText: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  loadingUsers: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
  },

  // Dropdown Trigger Card
  dropdownTriggerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  dropdownTriggerCardActive: {
    borderColor: '#0D8A58',
    backgroundColor: '#E8F8F0',
  },
  dropdownTriggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  dropdownTriggerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownTriggerAvatarActive: {
    backgroundColor: '#0D8A58',
  },
  dropdownTriggerAvatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  dropdownTriggerMeta: {
    flex: 1,
  },
  dropdownTriggerTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  dropdownTriggerPlaceholder: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94A3B8',
  },
  dropdownTriggerSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  dropdownChevronWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Amount & Preset Inputs
  amountInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
  },
  currencyPrefix: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0D8A58',
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    color: '#0F172A',
    paddingVertical: 0,
  },
  presetButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  presetBtnActive: {
    backgroundColor: '#F3E8FF',
    borderColor: '#C084FC',
  },
  presetBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  presetBtnTextActive: {
    color: '#7C3AED',
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F8F0',
    borderRadius: 14,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  infoBoxText: {
    flex: 1,
    fontSize: 12,
    color: '#065F46',
    lineHeight: 17,
    fontWeight: '500',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0D8A58',
    borderRadius: 16,
    paddingVertical: 15,
    gap: 8,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
    marginTop: 4,
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },

  // Modal / Bottom Sheet
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalDismissArea: {
    flex: 1,
  },
  bottomSheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '80%',
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 10,
  },
  dragHandleWrap: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  modalHeaderLeft: {
    flex: 1,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    marginHorizontal: 20,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
    marginBottom: 10,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 0,
  },
  modalStaffList: {
    maxHeight: 340,
  },
  modalStaffListContent: {
    paddingHorizontal: 20,
    paddingVertical: 4,
    gap: 8,
  },
  modalStaffCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  modalStaffCardSelected: {
    backgroundColor: '#E8F8F0',
    borderColor: '#0D8A58',
  },
  modalStaffLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  modalStaffAvatar: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalStaffAvatarSelected: {
    backgroundColor: '#0D8A58',
  },
  modalStaffAvatarText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
  },
  modalStaffAvatarTextSelected: {
    color: '#FFFFFF',
  },
  modalStaffMeta: {
    flex: 1,
  },
  modalStaffName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalStaffNameSelected: {
    color: '#0D8A58',
    fontWeight: '800',
  },
  modalStaffPhone: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  modalStaffRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  roleTag: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  roleTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  radioCircleSelected: {
    borderColor: '#0D8A58',
    backgroundColor: '#0D8A58',
  },
  emptySearchBox: {
    paddingVertical: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  emptySearchTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  emptySearchSub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
  },
  modalFooterBox: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  modalAddStaffBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8F8F0',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    paddingVertical: 11,
    gap: 8,
  },
  modalAddStaffBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0D8A58',
  },
});
