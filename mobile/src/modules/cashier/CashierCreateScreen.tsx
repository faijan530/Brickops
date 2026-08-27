import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/core/state/app-store';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickBrandFooter } from '@/design-system/components/BrickBrandFooter';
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
  const qc = useQueryClient();

  const { data: eligibleUsers = [], isLoading: usersLoading } = useQuery({
    queryKey: ['cashier-users', plantId],
    queryFn: () => cashierApi.users(plantId ?? undefined),
    enabled: Boolean(plantId),
  });

  const [userId, setUserId] = useState('');
  const [opening, setOpening] = useState('0');
  const [msg, setMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
      router.back();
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

          {/* Section 1: Staff Member Selection */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIconWrap}>
                <IconUser size={15} color="#0D8A58" />
              </View>
              <View style={styles.sectionHeaderText}>
                <Text style={styles.sectionTitle}>
                  {t('cashier.user', { defaultValue: 'Select Staff Member' })}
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
            ) : eligibleUsers.length === 0 ? (
              <View style={styles.emptyUsers}>
                <Text style={styles.emptyUsersText}>
                  {t('cashier.noEligibleUsers', {
                    defaultValue: 'No eligible staff members found for this plant.',
                  })}
                </Text>
              </View>
            ) : (
              <View style={styles.userListContainer}>
                {eligibleUsers.map((u) => {
                  const isSelected = u.id === userId;
                  return (
                    <PressableMotion
                      key={u.id}
                      style={[
                        styles.userItemCard,
                        isSelected && styles.userItemCardSelected,
                      ]}
                      scaleOnPress={0.98}
                      onPress={() => setUserId(u.id)}
                    >
                      <View style={styles.userItemLeft}>
                        <View
                          style={[
                            styles.radioCircle,
                            isSelected && styles.radioCircleSelected,
                          ]}
                        >
                          {isSelected && <IconCheck size={12} color="#FFFFFF" />}
                        </View>
                        <View style={styles.userMeta}>
                          <Text
                            style={[
                              styles.userName,
                              isSelected && styles.userNameSelected,
                            ]}
                          >
                            {u.fullName}
                          </Text>
                          <Text style={styles.userMobile}>
                            {u.mobile || t('common.noMobile', { defaultValue: 'No mobile' })}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.roleTag}>
                        <Text style={styles.roleTagText}>{u.roleName}</Text>
                      </View>
                    </PressableMotion>
                  );
                })}
              </View>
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
                  {t('cashier.opening', { defaultValue: 'Opening Cash Balance' })}
                </Text>
                <Text style={styles.sectionSub}>
                  {t('cashier.openingHelp', {
                    defaultValue: 'Posted once to server ledger as initial accountable cash',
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

          <BrickBrandFooter delay={80} />
        </ScrollView>
      </KeyboardAvoidingView>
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
  emptyUsers: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  emptyUsersText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
  userListContainer: {
    gap: 8,
  },
  userItemCard: {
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
  userItemCardSelected: {
    backgroundColor: '#E8F8F0',
    borderColor: '#0D8A58',
  },
  userItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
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
  userMeta: {
    flex: 1,
  },
  userName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  userNameSelected: {
    color: '#0D8A58',
    fontWeight: '800',
  },
  userMobile: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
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
});
