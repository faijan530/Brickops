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
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, type SupportedLocale } from '@/core/i18n';
import { managementApi } from '@/modules/management/api';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { BrickBrandFooter } from '@/design-system/components/BrickBrandFooter';
import { BrickConfirmModal } from '@/design-system/components/BrickConfirmModal';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import {
  AccountsHeaderIllustration,
  IconCheck,
  IconIndianRupee,
  IconReceivePayment,
  IconShieldAlert,
  IconUser,
  IconWallet,
} from '@/design-system/components/BrickIcons';
import { cashierApi } from './api';

function SendIcon({ size = 18, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 0,
          height: 0,
          backgroundColor: 'transparent',
          borderStyle: 'solid',
          borderLeftWidth: size * 0.45,
          borderRightWidth: size * 0.45,
          borderBottomWidth: size * 0.75,
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          borderBottomColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

export function CashHandoverScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const plantId = useAppStore((s) => s.activePlantId);
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
  const qc = useQueryClient();

  const staffQuery = useQuery({
    queryKey: ['staff', 'handover', plantId],
    queryFn: () =>
      managementApi.staff(
        plantId ? { plantId, status: 'ACTIVE' } : { status: 'ACTIVE' }
      ),
  });

  const cashiersQuery = useQuery({
    queryKey: ['cashiers', plantId],
    queryFn: () => cashierApi.list(plantId ?? undefined),
  });

  const summaryQuery = useQuery({
    queryKey: ['cashier-summary', id],
    queryFn: () => cashierApi.summary(id!),
    enabled: Boolean(id),
  });

  const sender = cashiersQuery.data?.find((c) => c.id === id);
  const availableBalance = Number(
    summaryQuery.data?.currentBalance ?? sender?.currentBalance ?? 0
  );

  const [receiver, setReceiver] = useState('');
  const [amount, setAmount] = useState('');
  const [remarks, setRemarks] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const receiverOptions = (staffQuery.data?.rows ?? []).filter(
    (u) => u.id !== sender?.userId
  );
  const selectedReceiver = receiverOptions.find((u) => u.id === receiver);

  const executeHandover = async () => {
    const requested = Number(amount);
    if (!id || !receiver || !Number.isFinite(requested) || requested <= 0) {
      setMsg(t('cashier.handoverValidation', { defaultValue: 'Choose a recipient and enter a valid handover amount.' }));
      return;
    }
    if (receiver === sender?.userId) {
      setMsg(t('cashier.cannotHandoverSelf', { defaultValue: 'Sender and receiver cannot be the same person.' }));
      return;
    }

    setBusy(true);
    setMsg(null);
    try {
      const fresh = await cashierApi.summary(id);
      const freshBal = Number(fresh.currentBalance);
      if (requested > freshBal) {
        setMsg(
          t('cashier.insufficientHandover', {
            defaultValue: `Handover cannot exceed available accountable cash (${formatCurrencyINR(
              freshBal,
              locale
            )}).`,
          })
        );
        return;
      }

      await cashierApi.handover({
        cashierId: id,
        amount: requested,
        receivedByUserId: receiver,
        handoverDate: new Date().toISOString(),
        ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
      });

      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['cashiers'] }),
        qc.invalidateQueries({ queryKey: ['cashier-summary', id] }),
        qc.invalidateQueries({ queryKey: ['cashier-ledger', id] }),
        qc.invalidateQueries({ queryKey: ['reports'] }),
      ]);

      router.back();
    } catch {
      setMsg(
        t('cashier.handoverFailed', {
          defaultValue: 'Cash handover could not be recorded. Please try again.',
        })
      );
    } finally {
      setBusy(false);
    }
  };

  const confirm = () => {
    const requested = Number(amount);
    if (!receiver || isNaN(requested) || requested <= 0) {
      setMsg(t('cashier.handoverValidation', { defaultValue: 'Select a recipient and enter a valid amount.' }));
      return;
    }
    setMsg(null);
    setShowConfirmModal(true);
  };

  return (
    <Screen
      scroll={false}
      style={styles.screenSafeArea}
      contentStyle={styles.screenContent}
    >
      {/* 1. Mint Header */}
      <BrickScreenHeader
        title={t('cashier.handover', { defaultValue: 'Cash Handover' })}
        subtitle={t('cashier.handoverSubtitle', {
          defaultValue: 'Transfer accountable cash from cashier',
        })}
        illustration={<AccountsHeaderIllustration width={108} height={98} />}
        showBack={true}
        onBack={() => router.back()}
        delay={0}
      />

      {/* 2. Form Body */}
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

          {/* Source Cashier Card */}
          <View style={styles.sourceCard}>
            <View style={styles.sourceCardHeader}>
              <View style={styles.sourceAvatar}>
                <IconWallet size={16} color="#7C3AED" />
              </View>
              <View style={styles.sourceMeta}>
                <Text style={styles.sourceLabel}>
                  {t('cashier.handoverFrom', { defaultValue: 'From Cashier' })}
                </Text>
                <Text style={styles.sourceName}>{sender?.user?.fullName ?? 'Cashier'}</Text>
                <Text style={styles.sourcePlant}>{sender?.plant?.name}</Text>
              </View>
            </View>

            <View style={styles.balanceDisplayBox}>
              <Text style={styles.balanceBoxLabel}>
                {t('cashier.availableBalance', { defaultValue: 'Available Accountable Cash' })}
              </Text>
              <Text style={styles.balanceBoxAmount}>
                {formatCurrencyINR(availableBalance, locale)}
              </Text>
            </View>
          </View>

          {/* Section 1: Receiver Selection */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIconWrap}>
                <IconUser size={15} color="#0D8A58" />
              </View>
              <View style={styles.sectionHeaderText}>
                <Text style={styles.sectionTitle}>
                  {t('cashier.receivedBy', { defaultValue: 'Handover To (Receiver)' })}
                </Text>
                <Text style={styles.sectionSub}>
                  {t('cashier.receiverHelp', {
                    defaultValue: 'Select active staff member receiving the cash',
                  })}
                </Text>
              </View>
            </View>

            {staffQuery.isLoading ? (
              <View style={styles.loadingStaff}>
                <ActivityIndicator color="#0D8A58" size="small" />
                <Text style={styles.loadingText}>
                  {t('common.loading', { defaultValue: 'Loading staff members...' })}
                </Text>
              </View>
            ) : receiverOptions.length === 0 ? (
              <View style={styles.emptyStaff}>
                <Text style={styles.emptyStaffText}>
                  {t('cashier.noOtherStaff', {
                    defaultValue: 'No other active staff members found at this plant.',
                  })}
                </Text>
              </View>
            ) : (
              <View style={styles.staffList}>
                {receiverOptions.map((u) => {
                  const isSelected = u.id === receiver;
                  return (
                    <PressableMotion
                      key={u.id}
                      style={[
                        styles.staffItemCard,
                        isSelected && styles.staffItemCardSelected,
                      ]}
                      scaleOnPress={0.98}
                      onPress={() => setReceiver(u.id)}
                    >
                      <View style={styles.staffItemLeft}>
                        <View
                          style={[
                            styles.radioCircle,
                            isSelected && styles.radioCircleSelected,
                          ]}
                        >
                          {isSelected && <IconCheck size={12} color="#FFFFFF" />}
                        </View>
                        <View style={styles.staffMeta}>
                          <Text
                            style={[
                              styles.staffName,
                              isSelected && styles.staffNameSelected,
                            ]}
                          >
                            {u.fullName}
                          </Text>
                          <Text style={styles.staffRole}>{u.role?.name}</Text>
                        </View>
                      </View>
                    </PressableMotion>
                  );
                })}
              </View>
            )}
          </View>

          {/* Section 2: Handover Amount */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconWrap, { backgroundColor: '#E0F2FE' }]}>
                <IconIndianRupee size={15} color="#0284C7" />
              </View>
              <View style={styles.sectionHeaderText}>
                <Text style={styles.sectionTitle}>
                  {t('expenses.amount', { defaultValue: 'Handover Amount' })}
                </Text>
                <Text style={styles.sectionSub}>
                  {t('cashier.amountHelp', {
                    defaultValue: 'Amount of physical cash being handed over',
                  })}
                </Text>
              </View>
            </View>

            {/* Currency Input */}
            <View style={styles.amountInputWrap}>
              <Text style={styles.currencyPrefix}>₹</Text>
              <TextInput
                style={styles.amountInput}
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor="#94A3B8"
              />
            </View>

            {/* Quick Fill Buttons */}
            <View style={styles.presetButtonsRow}>
              {availableBalance > 0 && (
                <PressableMotion
                  style={[
                    styles.presetBtn,
                    styles.fullBalancePresetBtn,
                    amount === String(availableBalance) && styles.fullBalancePresetBtnActive,
                  ]}
                  scaleOnPress={0.96}
                  onPress={() => setAmount(String(availableBalance))}
                >
                  <Text
                    style={[
                      styles.presetBtnText,
                      styles.fullBalancePresetText,
                      amount === String(availableBalance) && styles.fullBalancePresetTextActive,
                    ]}
                  >
                    {t('cashier.fullBalance', { defaultValue: 'Full Balance' })}
                  </Text>
                </PressableMotion>
              )}

              {['1000', '2000', '5000', '10000', '20000']
                .filter((v) => Number(v) <= availableBalance)
                .map((val) => (
                  <PressableMotion
                    key={val}
                    style={[
                      styles.presetBtn,
                      amount === val && styles.presetBtnActive,
                    ]}
                    scaleOnPress={0.96}
                    onPress={() => setAmount(val)}
                  >
                    <Text
                      style={[
                        styles.presetBtnText,
                        amount === val && styles.presetBtnTextActive,
                      ]}
                    >
                      ₹{Number(val).toLocaleString('en-IN')}
                    </Text>
                  </PressableMotion>
                ))}
            </View>
          </View>

          {/* Section 3: Notes / Remarks */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIconWrap, { backgroundColor: '#FEF3C7' }]}>
                <IconReceivePayment size={15} color="#D97706" />
              </View>
              <View style={styles.sectionHeaderText}>
                <Text style={styles.sectionTitle}>
                  {t('production.notes', { defaultValue: 'Handover Notes / Remarks (Optional)' })}
                </Text>
                <Text style={styles.sectionSub}>
                  {t('cashier.notesHelp', {
                    defaultValue: 'Transfer reason, receipt voucher reference, etc.',
                  })}
                </Text>
              </View>
            </View>

            <TextInput
              style={styles.textAreaInput}
              value={remarks}
              onChangeText={setRemarks}
              placeholder={t('cashier.remarksPlaceholder', {
                defaultValue: 'e.g. End of day plant cash handover to manager',
              })}
              placeholderTextColor="#94A3B8"
              multiline
              numberOfLines={3}
            />
          </View>

          {/* Info Card */}
          <View style={styles.infoBox}>
            <IconCheck size={18} color="#0D8A58" />
            <Text style={styles.infoBoxText}>
              {t('cashier.handoverHelp', {
                defaultValue:
                  'Moves accountable cash from this cashier. If the receiver has an active cashier account for this plant, BrickOps credits it automatically.',
              })}
            </Text>
          </View>

          {/* Action Button */}
          <PressableMotion
            style={[
              styles.submitButton,
              (!receiver || !amount || Number(amount) <= 0 || busy) &&
                styles.submitButtonDisabled,
            ]}
            scaleOnPress={0.98}
            disabled={!receiver || !amount || Number(amount) <= 0 || busy}
            onPress={confirm}
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <SendIcon size={18} color="#FFFFFF" />
                <Text style={styles.submitButtonText}>
                  {t('cashier.handoverSubmit', { defaultValue: 'Complete Cash Handover' })}
                </Text>
              </>
            )}
          </PressableMotion>

          <BrickBrandFooter delay={80} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* 3. Reusable Cash Handover Confirm Modal */}
      <BrickConfirmModal
        visible={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        onConfirm={async () => {
          setShowConfirmModal(false);
          await executeHandover();
        }}
        variant="cash"
        title={t('cashier.handover', { defaultValue: 'Cash Handover' })}
        subtitle={t('cashier.confirmSubtitle', { defaultValue: 'Authorize real cash transfer' })}
        message={`${t('cashier.handoverConfirmText', { defaultValue: 'Transfer' })} ${formatCurrencyINR(
          Number(amount) || 0,
          locale
        )} ${t('cashier.handoverToText', { defaultValue: 'to' })} ${selectedReceiver?.fullName ?? 'recipient'}?`}
        highlightLabel={t('cashier.handoverAmountLabel', { defaultValue: 'Transfer Amount' })}
        highlightAmount={formatCurrencyINR(Number(amount) || 0, locale)}
        highlightBadge={selectedReceiver?.fullName ? `To: ${selectedReceiver.fullName}` : undefined}
        highlightRows={[
          {
            label: t('cashier.handoverFrom', { defaultValue: 'From Cashier' }),
            value: sender?.user?.fullName ?? 'Current Cashier',
          },
          {
            label: t('cashier.receivedBy', { defaultValue: 'Recipient Staff' }),
            value: selectedReceiver?.fullName ?? 'Selected Recipient',
          },
          {
            label: t('cashier.availableBalance', { defaultValue: 'Available Cash' }),
            value: formatCurrencyINR(availableBalance, locale),
          },
          ...(remarks.trim()
            ? [
                {
                  label: t('production.notes', { defaultValue: 'Remarks' }),
                  value: remarks.trim(),
                },
              ]
            : []),
        ]}
        noticeText={t('cashier.handoverConfirmNote', {
          defaultValue: 'This posts a real cash transfer in the server ledger.',
        })}
        noticeType="security"
        confirmText={t('cashier.handoverConfirmBtn', { defaultValue: 'Yes, Handover Cash' })}
        cancelText={t('common.cancel', { defaultValue: 'Cancel' })}
        loading={busy}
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
  sourceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  sourceCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sourceAvatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F3E8FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sourceMeta: {
    flex: 1,
  },
  sourceLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  sourceName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 1,
  },
  sourcePlant: {
    fontSize: 12,
    color: '#64748B',
  },
  balanceDisplayBox: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  balanceBoxLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#047857',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  balanceBoxAmount: {
    fontSize: 22,
    fontWeight: '900',
    color: '#065F46',
    marginTop: 2,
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
  loadingStaff: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
  },
  emptyStaff: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  emptyStaffText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
  staffList: {
    gap: 8,
  },
  staffItemCard: {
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
  staffItemCardSelected: {
    backgroundColor: '#E8F8F0',
    borderColor: '#0D8A58',
  },
  staffItemLeft: {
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
  staffMeta: {
    flex: 1,
  },
  staffName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  staffNameSelected: {
    color: '#0D8A58',
    fontWeight: '800',
  },
  staffRole: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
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
    backgroundColor: '#E0F2FE',
    borderColor: '#7DD3FC',
  },
  presetBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  presetBtnTextActive: {
    color: '#0284C7',
  },
  fullBalancePresetBtn: {
    backgroundColor: '#F3E8FF',
    borderColor: '#DDD6FE',
  },
  fullBalancePresetBtnActive: {
    backgroundColor: '#7C3AED',
    borderColor: '#7C3AED',
  },
  fullBalancePresetText: {
    color: '#7C3AED',
  },
  fullBalancePresetTextActive: {
    color: '#FFFFFF',
  },
  textAreaInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
    fontSize: 14,
    color: '#0F172A',
    minHeight: 74,
    textAlignVertical: 'top',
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
    backgroundColor: '#7C3AED',
    borderRadius: 16,
    paddingVertical: 15,
    gap: 8,
    shadowColor: '#7C3AED',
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
