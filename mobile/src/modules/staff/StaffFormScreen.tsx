import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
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
  Building2,
  Check,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  Shield,
  User,
  Wallet,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { PeopleHeaderIllustration } from '@/design-system/components/BrickIcons';
import { useAppStore } from '@/core/state/app-store';
import { staffApi, type Staff } from './api';

interface StaffFormScreenProps {
  mode?: 'create' | 'edit';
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

  const [formError, setFormError] = useState<string | null>(null);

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
      Alert.alert('Success', 'Staff member updated successfully.');
      router.back();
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
      Alert.alert('Success', 'Staff member created successfully.');
      router.replace('/staff' as any);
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

            {/* Section 1: Staff Profile Information */}
            <MotionView delay={30} duration={240} translateY={4}>
              <View style={s.formCard}>
                <View style={s.sectionTitleGroup}>
                  <User size={16} color="#0D8A58" strokeWidth={2.2} />
                  <Text style={s.sectionTitle}>1. Staff Profile Details</Text>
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
              </View>
            </MotionView>

            {/* Section 2: Role Selection */}
            <MotionView delay={50} duration={240} translateY={4}>
              <View style={s.formCard}>
                <View style={s.sectionTitleGroup}>
                  <Shield size={16} color="#2563EB" strokeWidth={2.2} />
                  <Text style={s.sectionTitle}>2. Operational Role</Text>
                </View>
                <Text style={s.sectionSub}>
                  Select the role that defines this member&apos;s permissions.
                </Text>

                {rolesQuery.isLoading ? (
                  <ActivityIndicator size="small" color="#0D8A58" />
                ) : (
                  <View style={s.roleGrid}>
                    {(rolesQuery.data ?? []).map((r) => {
                      const isSelected = roleId === r.id;
                      return (
                        <Pressable
                          key={r.id}
                          style={[s.roleTile, isSelected && s.roleTileSelected]}
                          onPress={() => setRoleId(r.id)}
                        >
                          <View style={s.roleTileHeader}>
                            <Text
                              style={[
                                s.roleTileName,
                                isSelected && s.roleTileNameSelected,
                              ]}
                            >
                              {r.name}
                            </Text>
                            <View
                              style={[
                                s.roleRadioCircle,
                                isSelected && s.roleRadioCircleSelected,
                              ]}
                            >
                              {isSelected && <View style={s.roleRadioInner} />}
                            </View>
                          </View>
                          <Text style={s.roleTileDesc}>
                            {r.name === 'Owner'
                              ? 'Full business management & owner controls'
                              : r.name === 'Manager'
                              ? 'Plant oversight, operations & records'
                              : r.name === 'Cashier'
                              ? 'Cash desk, collections & daily ledger'
                              : 'Standard operational permissions'}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            </MotionView>

            {/* Section 3: Plant Assignment */}
            <MotionView delay={70} duration={240} translateY={4}>
              <View style={s.formCard}>
                <View style={s.plantSectionHeader}>
                  <View>
                    <View style={s.sectionTitleGroup}>
                      <Building2 size={16} color="#7C3AED" strokeWidth={2.2} />
                      <Text style={s.sectionTitle}>
                        3. Plant Access <Text style={s.requiredAsterisk}>*</Text>
                      </Text>
                    </View>
                    <Text style={s.sectionSub}>
                      Assign brick manufacturing plants this staff member can access.
                    </Text>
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
                              <Check size={14} color="#FFFFFF" strokeWidth={3} />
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
                                Current Active Plant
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

            {/* Section 4: Security / Password (Create Only) */}
            {!isEdit ? (
              <MotionView delay={90} duration={240} translateY={4}>
                <View style={s.formCard}>
                  <View style={s.sectionTitleGroup}>
                    <Lock size={16} color="#EA580C" strokeWidth={2.2} />
                    <Text style={s.sectionTitle}>
                      4. Login Credentials <Text style={s.requiredAsterisk}>*</Text>
                    </Text>
                  </View>
                  <Text style={s.sectionSub}>
                    Create a secure password (minimum 8 characters) for staff login.
                  </Text>

                  {/* Password */}
                  <View style={s.fieldGroup}>
                    <Text style={s.fieldLabel}>Password</Text>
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

                  {/* Confirm Password */}
                  <View style={s.fieldGroup}>
                    <Text style={s.fieldLabel}>Confirm Password</Text>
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
                </View>
              </MotionView>
            ) : null}

            {/* Section 5: Optional Cashier Setup (Create Only) */}
            {!isEdit ? (
              <MotionView delay={110} duration={240} translateY={4}>
                <View style={s.formCard}>
                  <View style={s.cashierToggleHeader}>
                    <View style={{ flex: 1 }}>
                      <View style={s.sectionTitleGroup}>
                        <Wallet size={16} color="#0D8A58" strokeWidth={2.2} />
                        <Text style={s.sectionTitle}>
                          5. Cashier Account (Optional)
                        </Text>
                      </View>
                      <Text style={s.sectionSub}>
                        Automatically set up a cash register for this staff member.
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
                        <Text style={s.fieldLabel}>
                          Opening Balance (₹ INR)
                        </Text>
                        <TextInput
                          style={s.textInput}
                          placeholder="0"
                          placeholderTextColor="#94A3B8"
                          value={openingBalance}
                          onChangeText={setOpeningBalance}
                          keyboardType="numeric"
                        />
                        <Text style={s.fieldHelp}>
                          Initial starting cash held by cashier at account opening.
                        </Text>
                      </View>
                    </View>
                  )}
                </View>
              </MotionView>
            ) : null}

            {/* Section 6: Status Selector */}
            <MotionView delay={130} duration={240} translateY={4}>
              <View style={s.formCard}>
                <Text style={s.sectionTitle}>
                  {isEdit ? '4. Account Status' : '6. Account Status'}
                </Text>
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
                        Staff member can log in and perform duties.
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
                        Login sessions revoked and access blocked.
                      </Text>
                    </View>
                  </Pressable>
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
          </ScrollView>
        </KeyboardAvoidingView>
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

  /* Error Banner */
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEF2F2',
    borderRadius: 12,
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
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sectionSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginBottom: 10,
  },
  requiredAsterisk: {
    color: '#DC2626',
    fontWeight: '800',
  },

  /* Form Fields */
  fieldGroup: {
    marginTop: 10,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 5,
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: '#0F172A',
  },
  fieldHelp: {
    fontSize: 10.5,
    color: '#94A3B8',
    marginTop: 3,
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
    borderColor: '#CBD5E1',
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  phonePrefixText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
  },
  phoneInput: {
    flex: 1,
  },

  /* Roles Grid */
  roleGrid: {
    gap: 7,
  },
  roleTile: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
  },
  roleTileSelected: {
    backgroundColor: '#E8F8F0',
    borderColor: '#0D8A58',
  },
  roleTileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roleTileName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  roleTileNameSelected: {
    color: '#0D8A58',
  },
  roleTileDesc: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  roleRadioCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleRadioCircleSelected: {
    borderColor: '#0D8A58',
  },
  roleRadioInner: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#0D8A58',
  },

  /* Plants Section */
  plantSectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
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
    gap: 7,
    marginTop: 6,
  },
  plantCheckboxCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  plantCheckboxCardSelected: {
    backgroundColor: '#E8F8F0',
    borderColor: '#0D8A58',
  },
  checkboxSquare: {
    width: 20,
    height: 20,
    borderRadius: 5,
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
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  plantCardNameSelected: {
    color: '#0D8A58',
  },
  currentActiveTag: {
    fontSize: 10,
    color: '#0D8A58',
    fontWeight: '700',
    marginTop: 1,
  },

  /* Password Wrapper */
  passwordInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 9,
    paddingRight: 10,
  },
  eyeButton: {
    padding: 6,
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
  },
  cashierFormBody: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  plantChoiceChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  plantChoiceChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  plantChoiceChipSelected: {
    backgroundColor: '#E8F8F0',
    borderColor: '#0D8A58',
  },
  plantChoiceChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  plantChoiceChipTextSelected: {
    color: '#0D8A58',
    fontWeight: '800',
  },

  /* Status Select */
  statusSelectRow: {
    gap: 7,
  },
  statusOptionTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusOptionTileActive: {
    backgroundColor: '#E8F8F0',
    borderColor: '#0D8A58',
  },
  statusOptionTileInactive: {
    backgroundColor: '#FFF1F2',
    borderColor: '#FDA4AF',
  },
  statusOptionRadio: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRadioDotActive: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#0D8A58',
  },
  statusRadioDotInactive: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#E11D48',
  },
  statusOptionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  statusOptionTitleActive: {
    color: '#0D8A58',
  },
  statusOptionTitleInactive: {
    color: '#E11D48',
  },
  statusOptionDesc: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 1,
  },

  /* Submit Button */
  submitContainer: {
    marginTop: 8,
  },
  submitBtn: {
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
  submitBtnDisabled: {
    opacity: 0.7,
  },
  submitBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
