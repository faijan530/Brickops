import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  Briefcase,
  Building2,
  Calculator,
  Check,
  ChevronDown,
  ChevronRight,
  Crown,
  Eye,
  EyeOff,
  Lock,
  Shield,
  Truck,
  User,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { PeopleHeaderIllustration } from '@/design-system/components/BrickIcons';
import { BrickBrandFooter } from '@/design-system/components/BrickBrandFooter';
import { useAppStore } from '@/core/state/app-store';
import { BrickConfirmModal } from '@/design-system/components/BrickConfirmModal';
import { staffApi } from './api';

interface StaffFormScreenProps {
  mode?: 'create' | 'edit';
}

function getRoleMeta(roleName: string = '') {
  const norm = roleName.toLowerCase().trim();
  if (norm.includes('owner')) {
    return {
      name: roleName,
      desc: 'Full business ownership, financial control & staff oversight',
      color: '#D97706',
      bgColor: '#FEF3C7',
      borderColor: '#FDE68A',
      Icon: Crown,
    };
  }
  if (norm.includes('manager')) {
    return {
      name: roleName,
      desc: 'Plant management, operations oversight & record approvals',
      color: '#2563EB',
      bgColor: '#EFF6FF',
      borderColor: '#BFDBFE',
      Icon: Briefcase,
    };
  }
  if (norm.includes('accountant')) {
    return {
      name: roleName,
      desc: 'Financial ledger, customer/vendor payments & expense vouchers',
      color: '#0D8A58',
      bgColor: '#ECFDF5',
      borderColor: '#A7F3D0',
      Icon: Calculator,
    };
  }
  if (norm.includes('cashier')) {
    return {
      name: roleName,
      desc: 'Cash counter register, daily collections & cash handovers',
      color: '#7C3AED',
      bgColor: '#FAF5FF',
      borderColor: '#E9D5FF',
      Icon: Wallet,
    };
  }
  if (norm.includes('supervisor')) {
    return {
      name: roleName,
      desc: 'Production shift monitoring, kiln operations & daily labour tracking',
      color: '#0284C7',
      bgColor: '#F0F9FF',
      borderColor: '#BAE6FD',
      Icon: UserCheck,
    };
  }
  if (norm.includes('driver')) {
    return {
      name: roleName,
      desc: 'Logistics delivery tracking, transport trips & dispatches',
      color: '#EA580C',
      bgColor: '#FFF7ED',
      borderColor: '#FFEDD5',
      Icon: Truck,
    };
  }
  return {
    name: roleName,
    desc: 'Standard operational permissions & authorized plant access',
    color: '#0D8A58',
    bgColor: '#E8F8F0',
    borderColor: '#A7F3D0',
    Icon: Shield,
  };
}

export function StaffFormScreen({ mode = 'create' }: StaffFormScreenProps) {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const isEdit = mode === 'edit' || Boolean(id && mode !== 'create');
  const qc = useQueryClient();
  const activePlantId = useAppStore((s) => s.activePlantId);

  // Form State
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [roleId, setRoleId] = useState('');
  const [plantIds, setPlantIds] = useState<string[]>([]);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');

  // Cashier setup (create only)
  const [createCashier, setCreateCashier] = useState(false);
  const [cashierPlantId, setCashierPlantId] = useState('');
  const [openingBalance, setOpeningBalance] = useState('0');

  // Role selector modal state
  const [roleModalVisible, setRoleModalVisible] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Success modal state
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [successModalData, setSuccessModalData] = useState<{
    title: string;
    subtitle: string;
    message: string;
    isEditAction: boolean;
  } | null>(null);

  // Fetch Roles
  const rolesQuery = useQuery({
    queryKey: ['staff', 'roles'],
    queryFn: staffApi.roles,
  });

  // Fetch Plants
  const plantsQuery = useQuery({
    queryKey: ['staff', 'plants'],
    queryFn: staffApi.plants,
  });

  // Fetch Staff Detail if in edit mode
  const staffDetailQuery = useQuery({
    queryKey: ['staff', 'detail', id],
    queryFn: () => staffApi.get(id!),
    enabled: isEdit && Boolean(id),
  });

  // Populate edit fields
  useEffect(() => {
    if (isEdit && staffDetailQuery.data) {
      const s = staffDetailQuery.data;
      // Form hydration from fetched server state is intentional here.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFullName(s.fullName || '');
      setMobile(s.mobile || '');
      setEmail(s.email || '');
      setRoleId(s.role?.id || '');
      setPlantIds((s.memberships ?? []).map((m) => m.plant.id));
      setStatus(s.status || 'ACTIVE');
    }
  }, [isEdit, staffDetailQuery.data]);

  // Set default role and active plant on create
  useEffect(() => {
    if (!isEdit) {
      if (rolesQuery.data && rolesQuery.data.length > 0 && !roleId) {
        const firstRole = rolesQuery.data[0];
        if (firstRole?.id) {
          // Async role data supplies the initial create-form default.
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setRoleId(firstRole.id);
        }
      }
      if (activePlantId && plantIds.length === 0) {
        setPlantIds([activePlantId]);
        setCashierPlantId(activePlantId);
      }
    }
  }, [isEdit, rolesQuery.data, activePlantId, roleId, plantIds.length]);

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: (payload: {
      fullName: string;
      mobile: string;
      email?: string | null;
      roleId: string;
      plantIds: string[];
      status: 'ACTIVE' | 'INACTIVE';
    }) => staffApi.update(id!, payload),
    onSuccess: async () => {
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['staff'] }),
        qc.invalidateQueries({ queryKey: ['cashiers'] }),
      ]);
      setSuccessModalData({
        title: 'Staff Profile Updated',
        subtitle: 'Changes saved successfully',
        message: `${fullName.trim() || 'Staff member'} has been updated with active permissions.`,
        isEditAction: true,
      });
      setSuccessModalVisible(true);
    },
    onError: (err: any) => {
      const msg = err?.message || 'Failed to update staff member.';
      if (msg.includes('STAFF_DUPLICATE') || msg.includes('already registered')) {
        setFormError('A staff member with this mobile number or email already exists.');
      } else if (msg.includes('LAST_OWNER_PROTECTION') || msg.includes('last active Owner')) {
        setFormError('Cannot demote or deactivate the last active Owner of the business.');
      } else if (
        msg.includes('ACTIVE_CASHIER_PLANT_REMOVAL_RESTRICTED') ||
        msg.includes('active Cashier account')
      ) {
        setFormError(
          'A plant assignment cannot be removed while the staff member has an active Cashier account for that plant. Deactivate the Cashier account first.'
        );
      } else {
        setFormError(msg);
      }
    },
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: (payload: {
      fullName: string;
      mobile: string;
      email?: string | null | undefined;
      roleId: string;
      plantIds: string[];
      password: string;
      status: 'ACTIVE' | 'INACTIVE';
      createCashier?: boolean | undefined;
      cashierPlantId?: string | undefined;
      openingBalance?: number | undefined;
    }) => staffApi.create(payload),
    onSuccess: async () => {
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['staff'] }),
        qc.invalidateQueries({ queryKey: ['cashiers'] }),
      ]);
      setSuccessModalData({
        title: 'Staff Member Created',
        subtitle: 'Account configured & access enabled',
        message: `${fullName.trim() || 'Staff member'} has been assigned with active plant access.`,
        isEditAction: false,
      });
      setSuccessModalVisible(true);
    },
    onError: (err: any) => {
      const msg = err?.message || 'Failed to create staff member.';
      if (msg.includes('STAFF_DUPLICATE') || msg.includes('already exists')) {
        setFormError('A staff member with this mobile number or email already exists.');
      } else {
        setFormError(msg);
      }
    },
  });

  const handleSuccessClose = () => {
    setSuccessModalVisible(false);
    if (successModalData?.isEditAction) {
      router.back();
    } else {
      router.replace('/staff' as any);
    }
  };

  const togglePlant = (pId: string) => {
    setPlantIds((prev) => {
      const exists = prev.includes(pId);
      const next = exists ? prev.filter((x) => x !== pId) : [...prev, pId];
      if (createCashier && !next.includes(cashierPlantId)) {
        setCashierPlantId(next[0] ?? '');
      }
      return next;
    });
  };

  const selectAllPlants = () => {
    const all = (plantsQuery.data ?? []).map((p) => p.id);
    setPlantIds(all);
    if (!cashierPlantId && all.length > 0) {
      setCashierPlantId(all[0] ?? '');
    }
  };

  const clearAllPlants = () => {
    setPlantIds([]);
    setCashierPlantId('');
  };

  const handleSubmit = () => {
    setFormError(null);

    const cleanName = fullName.trim();
    const cleanMobile = mobile.trim().replace(/[^0-9]/g, '');
    const cleanEmail = email.trim() || undefined;

    if (cleanName.length < 2) {
      setFormError('Full name must be at least 2 characters.');
      return;
    }

    if (cleanMobile.length !== 10 || !/^[6-9]\d{9}$/.test(cleanMobile)) {
      setFormError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    if (!roleId) {
      setFormError('Please select an operational role.');
      return;
    }

    if (plantIds.length === 0) {
      setFormError('Please assign at least one plant to this staff member.');
      return;
    }

    if (!isEdit) {
      if (!password || password.length < 8) {
        setFormError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setFormError('Passwords do not match. Please re-enter.');
        return;
      }

      if (createCashier) {
        if (!cashierPlantId) {
          setFormError('Please select a plant for the cashier account.');
          return;
        }
        if (!plantIds.includes(cashierPlantId)) {
          setFormError('Cashier plant must be one of the assigned plants.');
          return;
        }
        const openBal = Number(openingBalance);
        if (Number.isNaN(openBal) || openBal < 0) {
          setFormError('Opening balance must be 0 or a positive number.');
          return;
        }
      }

      createMutation.mutate({
        fullName: cleanName,
        mobile: cleanMobile,
        email: cleanEmail,
        roleId,
        plantIds,
        password,
        status,
        createCashier,
        cashierPlantId: createCashier ? cashierPlantId : undefined,
        openingBalance: createCashier ? Number(openingBalance) || 0 : undefined,
      });
    } else {
      updateMutation.mutate({
        fullName: cleanName,
        mobile: cleanMobile,
        email: cleanEmail ?? null,
        roleId,
        plantIds,
        status,
      });
    }
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  // Selected role meta
  const selectedRole = (rolesQuery.data ?? []).find((r) => r.id === roleId);
  const selectedRoleMeta = getRoleMeta(selectedRole?.name);
  const SelectedRoleIcon = selectedRoleMeta.Icon;

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={
            isEdit
              ? t('management.editStaff', { defaultValue: 'Edit Staff' })
              : t('management.addStaff', { defaultValue: 'Add Staff' })
          }
          subtitle={
            isEdit
              ? 'Update profile details, roles, and plant assignments'
              : 'Create a new staff user with role & plant access permissions'
          }
          illustration={<PeopleHeaderIllustration width={120} height={96} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            style={s.scrollView}
            contentContainerStyle={s.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Error Banner */}
            {formError ? (
              <MotionView delay={10} duration={200} translateY={-4}>
                <View style={s.errorBanner}>
                  <AlertCircle size={20} color="#DC2626" strokeWidth={2.2} />
                  <Text style={s.errorBannerText}>{formError}</Text>
                </View>
              </MotionView>
            ) : null}

            {/* Main Unified Group 1: Profile & Operational Role */}
            <MotionView delay={30} duration={240} translateY={4}>
              <View style={s.formCard}>
                <View style={s.cardHeader}>
                  <View style={s.cardIconCircle}>
                    <User size={18} color="#0D8A58" strokeWidth={2.2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.cardTitle}>1. Staff Profile & Role</Text>
                    <Text style={s.cardSubtitle}>
                      Basic contact details and operational access level
                    </Text>
                  </View>
                </View>

                {/* Full Name */}
                <View style={s.fieldGroup}>
                  <Text style={s.fieldLabel}>
                    Full Name <Text style={s.requiredAsterisk}>*</Text>
                  </Text>
                  <TextInput
                    style={s.textInput}
                    placeholder="e.g. Ramesh Sharma"
                    placeholderTextColor="#94A3B8"
                    value={fullName}
                    onChangeText={setFullName}
                    autoCapitalize="words"
                  />
                </View>

                {/* Mobile Number */}
                <View style={s.fieldGroup}>
                  <Text style={s.fieldLabel}>
                    Mobile Number (10 Digits) <Text style={s.requiredAsterisk}>*</Text>
                  </Text>
                  <View style={s.phoneInputWrapper}>
                    <View style={s.phonePrefixBox}>
                      <Text style={s.phonePrefixText}>🇮🇳 +91</Text>
                    </View>
                    <TextInput
                      style={[s.textInput, s.phoneInput]}
                      placeholder="9876543210"
                      placeholderTextColor="#94A3B8"
                      value={mobile}
                      onChangeText={(val) =>
                        setMobile(val.replace(/[^0-9]/g, '').slice(0, 10))
                      }
                      keyboardType="phone-pad"
                      maxLength={10}
                    />
                  </View>
                  <Text style={s.fieldHelp}>
                    Used as the primary username for staff app login.
                  </Text>
                </View>

                {/* Email Address (Optional) */}
                <View style={s.fieldGroup}>
                  <Text style={s.fieldLabel}>Email Address (Optional)</Text>
                  <TextInput
                    style={s.textInput}
                    placeholder="ramesh@example.com"
                    placeholderTextColor="#94A3B8"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>

                <View style={s.innerDivider} />

                {/* Operational Role Dropdown */}
                <View style={s.fieldGroup}>
                  <View style={s.labelRow}>
                    <Text style={s.fieldLabel}>
                      Operational Role <Text style={s.requiredAsterisk}>*</Text>
                    </Text>
                    <Text style={s.fieldTag}>Permissions</Text>
                  </View>

                  {rolesQuery.isLoading ? (
                    <View style={s.loadingTrigger}>
                      <ActivityIndicator size="small" color="#0D8A58" />
                      <Text style={s.loadingTriggerText}>Loading roles...</Text>
                    </View>
                  ) : (
                    <Pressable
                      style={[
                        s.dropdownTrigger,
                        roleModalVisible && s.dropdownTriggerActive,
                      ]}
                      onPress={() => setRoleModalVisible(true)}
                    >
                      <View style={s.dropdownTriggerLeft}>
                        <View
                          style={[
                            s.roleTriggerIconBox,
                            {
                              backgroundColor: selectedRoleMeta.bgColor,
                              borderColor: selectedRoleMeta.borderColor,
                            },
                          ]}
                        >
                          <SelectedRoleIcon size={18} color={selectedRoleMeta.color} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={s.dropdownTriggerTitle}>
                            {selectedRole?.name || 'Select operational role...'}
                          </Text>
                          <Text style={s.dropdownTriggerSubtitle} numberOfLines={1}>
                            {selectedRoleMeta.desc}
                          </Text>
                        </View>
                      </View>
                      <View style={s.dropdownChevronPill}>
                        <ChevronDown size={16} color="#64748B" />
                      </View>
                    </Pressable>
                  )}
                </View>
              </View>
            </MotionView>

            {/* Main Unified Group 2: Plant Access */}
            <MotionView delay={50} duration={240} translateY={4}>
              <View style={s.formCard}>
                <View style={s.cardHeaderBetween}>
                  <View style={s.cardHeaderLeft}>
                    <View style={[s.cardIconCircle, { backgroundColor: '#F5F3FF' }]}>
                      <Building2 size={18} color="#7C3AED" strokeWidth={2.2} />
                    </View>
                    <View>
                      <Text style={s.cardTitle}>
                        2. Plant Access <Text style={s.requiredAsterisk}>*</Text>
                      </Text>
                      <Text style={s.cardSubtitle}>
                        Select brick plants accessible by this staff member
                      </Text>
                    </View>
                  </View>
                  <View style={s.plantQuickActions}>
                    <Pressable onPress={selectAllPlants} hitSlop={6}>
                      <Text style={s.quickSelectText}>Select All</Text>
                    </Pressable>
                    <Text style={{ color: '#CBD5E1' }}>|</Text>
                    <Pressable onPress={clearAllPlants} hitSlop={6}>
                      <Text style={s.quickSelectText}>Clear</Text>
                    </Pressable>
                  </View>
                </View>

                {plantsQuery.isLoading ? (
                  <ActivityIndicator size="small" color="#0D8A58" />
                ) : (
                  <View style={s.plantGrid}>
                    {(plantsQuery.data ?? []).map((p) => {
                      const isChecked = plantIds.includes(p.id);
                      return (
                        <Pressable
                          key={p.id}
                          style={[
                            s.plantCheckboxCard,
                            isChecked && s.plantCheckboxCardSelected,
                          ]}
                          onPress={() => togglePlant(p.id)}
                        >
                          <View
                            style={[
                              s.checkboxSquare,
                              isChecked && s.checkboxSquareSelected,
                            ]}
                          >
                            {isChecked && (
                              <Check size={13} color="#FFFFFF" strokeWidth={3} />
                            )}
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text
                              style={[
                                s.plantCardName,
                                isChecked && s.plantCardNameSelected,
                              ]}
                            >
                              {p.name}
                            </Text>
                            {p.id === activePlantId && (
                              <Text style={s.currentActiveTag}>
                                • Current Active Plant
                              </Text>
                            )}
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            </MotionView>

            {/* Main Unified Group 3: Security & Account Configuration */}
            <MotionView delay={70} duration={240} translateY={4}>
              <View style={s.formCard}>
                <View style={s.cardHeader}>
                  <View style={[s.cardIconCircle, { backgroundColor: '#FFF7ED' }]}>
                    <Lock size={18} color="#EA580C" strokeWidth={2.2} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.cardTitle}>
                      {isEdit ? '3. Account Settings' : '3. Credentials & Settings'}
                    </Text>
                    <Text style={s.cardSubtitle}>
                      {isEdit
                        ? 'Account status and cashier integration'
                        : 'Secure app login password & account configuration'}
                    </Text>
                  </View>
                </View>

                {/* Password Fields (Create Only) */}
                {!isEdit && (
                  <>
                    <View style={s.fieldGroup}>
                      <Text style={s.fieldLabel}>
                        Password (Min. 8 characters) <Text style={s.requiredAsterisk}>*</Text>
                      </Text>
                      <View style={s.passwordInputWrapper}>
                        <TextInput
                          style={[s.textInput, { flex: 1, borderWidth: 0 }]}
                          placeholder="••••••••"
                          placeholderTextColor="#94A3B8"
                          value={password}
                          onChangeText={setPassword}
                          secureTextEntry={!showPassword}
                          autoCapitalize="none"
                        />
                        <Pressable
                          style={s.eyeButton}
                          onPress={() => setShowPassword((v) => !v)}
                          hitSlop={8}
                        >
                          {showPassword ? (
                            <EyeOff size={18} color="#64748B" strokeWidth={2.2} />
                          ) : (
                            <Eye size={18} color="#64748B" strokeWidth={2.2} />
                          )}
                        </Pressable>
                      </View>
                    </View>

                    <View style={s.fieldGroup}>
                      <Text style={s.fieldLabel}>
                        Confirm Password <Text style={s.requiredAsterisk}>*</Text>
                      </Text>
                      <TextInput
                        style={s.textInput}
                        placeholder="••••••••"
                        placeholderTextColor="#94A3B8"
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                      />
                      {confirmPassword.length > 0 && password !== confirmPassword && (
                        <Text style={s.passwordMismatchText}>
                          Passwords do not match
                        </Text>
                      )}
                    </View>

                    <View style={s.innerDivider} />
                  </>
                )}

                {/* Optional Cashier Setup (Create Only) */}
                {!isEdit && (
                  <>
                    <View style={s.cashierToggleHeader}>
                      <View style={{ flex: 1, paddingRight: 12 }}>
                        <Text style={s.cashierToggleTitle}>Cashier Register (Optional)</Text>
                        <Text style={s.cashierToggleSub}>
                          Automatically initialize a cash drawer desk for this staff member
                        </Text>
                      </View>
                      <Switch
                        value={createCashier}
                        onValueChange={setCreateCashier}
                        trackColor={{ false: '#CBD5E1', true: '#A7F3D0' }}
                        thumbColor={createCashier ? '#0D8A58' : '#F8FAFC'}
                      />
                    </View>

                    {createCashier && (
                      <View style={s.cashierFormBody}>
                        {/* Cashier Plant Select */}
                        <View style={s.fieldGroup}>
                          <Text style={s.fieldLabel}>
                            Cashier Plant <Text style={s.requiredAsterisk}>*</Text>
                          </Text>
                          <View style={s.plantChoiceChips}>
                            {plantIds.map((pId) => {
                              const plantObj = (plantsQuery.data ?? []).find(
                                (p) => p.id === pId
                              );
                              const isChosen = cashierPlantId === pId;
                              return (
                                <Pressable
                                  key={pId}
                                  style={[
                                    s.plantChoiceChip,
                                    isChosen && s.plantChoiceChipSelected,
                                  ]}
                                  onPress={() => setCashierPlantId(pId)}
                                >
                                  <Text
                                    style={[
                                      s.plantChoiceChipText,
                                      isChosen && s.plantChoiceChipTextSelected,
                                    ]}
                                  >
                                    {plantObj?.name || 'Plant'}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>

                        {/* Opening Cash Balance */}
                        <View style={s.fieldGroup}>
                          <Text style={s.fieldLabel}>Opening Cash Balance (₹ INR)</Text>
                          <TextInput
                            style={s.textInput}
                            placeholder="0"
                            placeholderTextColor="#94A3B8"
                            value={openingBalance}
                            onChangeText={setOpeningBalance}
                            keyboardType="numeric"
                          />
                          <Text style={s.fieldHelp}>
                            Initial physical cash amount held by cashier at register creation.
                          </Text>
                        </View>
                      </View>
                    )}

                    <View style={s.innerDivider} />
                  </>
                )}

                {/* Account Status */}
                <View style={s.fieldGroup}>
                  <Text style={s.fieldLabel}>Account Status</Text>
                  <View style={s.statusSelectRow}>
                    <Pressable
                      style={[
                        s.statusOptionTile,
                        status === 'ACTIVE' && s.statusOptionTileActive,
                      ]}
                      onPress={() => setStatus('ACTIVE')}
                    >
                      <View style={s.statusOptionRadio}>
                        {status === 'ACTIVE' && <View style={s.statusRadioDotActive} />}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            s.statusOptionTitle,
                            status === 'ACTIVE' && s.statusOptionTitleActive,
                          ]}
                        >
                          Active
                        </Text>
                        <Text style={s.statusOptionDesc}>
                          Staff member can sign in and perform daily tasks.
                        </Text>
                      </View>
                    </Pressable>

                    <Pressable
                      style={[
                        s.statusOptionTile,
                        status === 'INACTIVE' && s.statusOptionTileInactive,
                      ]}
                      onPress={() => setStatus('INACTIVE')}
                    >
                      <View style={s.statusOptionRadio}>
                        {status === 'INACTIVE' && (
                          <View style={s.statusRadioDotInactive} />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            s.statusOptionTitle,
                            status === 'INACTIVE' && s.statusOptionTitleInactive,
                          ]}
                        >
                          Inactive
                        </Text>
                        <Text style={s.statusOptionDesc}>
                          App access blocked and login sessions revoked.
                        </Text>
                      </View>
                    </Pressable>
                  </View>
                </View>
              </View>
            </MotionView>

            {/* Submit Action Button */}
            <View style={s.submitContainer}>
              <PressableMotion
                scaleOnPress={0.98}
                style={[s.submitBtn, isSubmitting && s.submitBtnDisabled]}
                onPress={handleSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={s.submitBtnText}>
                      {isEdit ? 'Save Changes' : 'Create Staff Member'}
                    </Text>
                    <ChevronRight size={18} color="#FFFFFF" strokeWidth={2.5} />
                  </>
                )}
              </PressableMotion>
            </View>

            {/* BrickOps Brand Footer */}
            <BrickBrandFooter delay={90} />
          </ScrollView>
        </KeyboardAvoidingView>

        {/* Operational Role Selector Bottom Sheet Modal */}
        <Modal
          visible={roleModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setRoleModalVisible(false)}
        >
          <Pressable
            style={s.modalBackdrop}
            onPress={() => setRoleModalVisible(false)}
          >
            <Pressable
              style={s.modalSheet}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={s.modalHandleBar} />
              <View style={s.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={s.modalTitle}>Select Operational Role</Text>
                  <Text style={s.modalSub}>
                    Defines user permissions, security access & plant duties
                  </Text>
                </View>
                <Pressable
                  style={s.modalCloseBtn}
                  onPress={() => setRoleModalVisible(false)}
                  hitSlop={8}
                >
                  <X size={18} color="#64748B" />
                </Pressable>
              </View>

              <ScrollView
                style={s.modalListScroll}
                contentContainerStyle={s.modalListContent}
                showsVerticalScrollIndicator={false}
              >
                {(rolesQuery.data ?? []).map((r) => {
                  const isSelected = roleId === r.id;
                  const meta = getRoleMeta(r.name);
                  const RoleIcon = meta.Icon;

                  return (
                    <Pressable
                      key={r.id}
                      style={[
                        s.roleModalCard,
                        isSelected && s.roleModalCardSelected,
                      ]}
                      onPress={() => {
                        setRoleId(r.id);
                        setRoleModalVisible(false);
                      }}
                    >
                      <View
                        style={[
                          s.roleModalIconBox,
                          {
                            backgroundColor: meta.bgColor,
                            borderColor: meta.borderColor,
                          },
                        ]}
                      >
                        <RoleIcon size={20} color={meta.color} />
                      </View>
                      <View style={s.roleModalCardBody}>
                        <View style={s.roleModalCardTop}>
                          <Text
                            style={[
                              s.roleModalCardTitle,
                              isSelected && { color: meta.color },
                            ]}
                          >
                            {r.name}
                          </Text>
                          {isSelected && (
                            <View
                              style={[
                                s.roleSelectedBadge,
                                { backgroundColor: meta.bgColor },
                              ]}
                            >
                              <Check size={12} color={meta.color} strokeWidth={3} />
                              <Text
                                style={[
                                  s.roleSelectedBadgeText,
                                  { color: meta.color },
                                ]}
                              >
                                Selected
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text style={s.roleModalCardDesc}>{meta.desc}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </Pressable>
          </Pressable>
        </Modal>

        {/* Success Alert Modal */}
        <BrickConfirmModal
          visible={successModalVisible}
          onClose={handleSuccessClose}
          onConfirm={handleSuccessClose}
          title={successModalData?.title || 'Success'}
          subtitle={successModalData?.subtitle}
          message={successModalData?.message}
          variant="success"
          confirmText="Done"
          cancelable={false}
          highlightRows={[
            { label: 'Staff Member', value: fullName.trim() || 'Staff Member' },
            { label: 'Role', value: selectedRole?.name || 'Staff' },
            {
              label: 'Assigned Plants',
              value: `${plantIds.length} plant${plantIds.length > 1 ? 's' : ''}`,
            },
          ]}
        />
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
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 40,
    gap: 12,
  },

  /* Error Banner */
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEF2F2',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    color: '#DC2626',
    fontWeight: '600',
  },

  /* Form Cards */
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  cardHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  cardHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cardIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.2,
  },
  cardSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  requiredAsterisk: {
    color: '#DC2626',
    fontWeight: '800',
  },
  innerDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 4,
  },

  /* Form Fields */
  fieldGroup: {
    marginTop: 2,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  fieldTag: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  fieldHelp: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 4,
  },

  /* Phone Input */
  phoneInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  phonePrefixBox: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  phonePrefixText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
  phoneInput: {
    flex: 1,
  },

  /* Dropdown Trigger */
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    gap: 10,
  },
  dropdownTriggerActive: {
    borderColor: '#0D8A58',
    backgroundColor: '#F0FDF4',
  },
  dropdownTriggerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  roleTriggerIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  dropdownTriggerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  dropdownTriggerSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  dropdownChevronPill: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
  },
  loadingTriggerText: {
    fontSize: 13,
    color: '#64748B',
  },

  /* Plants Section */
  plantQuickActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  quickSelectText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D8A58',
  },
  plantGrid: {
    gap: 8,
    marginTop: 4,
  },
  plantCheckboxCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  plantCheckboxCardSelected: {
    backgroundColor: '#F0FDF4',
    borderColor: '#A7F3D0',
  },
  checkboxSquare: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSquareSelected: {
    backgroundColor: '#0D8A58',
    borderColor: '#0D8A58',
  },
  plantCardName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  plantCardNameSelected: {
    color: '#065F46',
    fontWeight: '800',
  },
  currentActiveTag: {
    fontSize: 10.5,
    color: '#0D8A58',
    fontWeight: '700',
    marginTop: 2,
  },

  /* Password Wrapper */
  passwordInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingRight: 10,
  },
  eyeButton: {
    padding: 8,
  },
  passwordMismatchText: {
    fontSize: 11,
    color: '#DC2626',
    fontWeight: '600',
    marginTop: 4,
  },

  /* Cashier Setup */
  cashierToggleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  cashierToggleTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  cashierToggleSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  cashierFormBody: {
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 8,
  },
  plantChoiceChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  plantChoiceChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  plantChoiceChipSelected: {
    backgroundColor: '#F0FDF4',
    borderColor: '#0D8A58',
  },
  plantChoiceChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  plantChoiceChipTextSelected: {
    color: '#0D8A58',
    fontWeight: '800',
  },

  /* Status Select */
  statusSelectRow: {
    gap: 8,
  },
  statusOptionTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusOptionTileActive: {
    backgroundColor: '#F0FDF4',
    borderColor: '#A7F3D0',
  },
  statusOptionTileInactive: {
    backgroundColor: '#FFF1F2',
    borderColor: '#FDA4AF',
  },
  statusOptionRadio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRadioDotActive: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0D8A58',
  },
  statusRadioDotInactive: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E11D48',
  },
  statusOptionTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  statusOptionTitleActive: {
    color: '#065F46',
  },
  statusOptionTitleInactive: {
    color: '#E11D48',
  },
  statusOptionDesc: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },

  /* Submit Button */
  submitContainer: {
    marginTop: 6,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0D8A58',
    paddingVertical: 14,
    borderRadius: 14,
    shadowColor: '#0D8A58',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 3,
  },
  submitBtnDisabled: {
    opacity: 0.7,
  },
  submitBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },

  /* Modal Bottom Sheet */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    maxHeight: '80%',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  modalHandleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginBottom: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalListScroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  modalListContent: {
    gap: 10,
    paddingBottom: 16,
  },
  roleModalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  roleModalCardSelected: {
    backgroundColor: '#F0FDF4',
    borderColor: '#0D8A58',
  },
  roleModalIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  roleModalCardBody: {
    flex: 1,
  },
  roleModalCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  roleModalCardTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  roleSelectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  roleSelectedBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  roleModalCardDesc: {
    fontSize: 11.5,
    color: '#64748B',
    lineHeight: 16,
  },
});
