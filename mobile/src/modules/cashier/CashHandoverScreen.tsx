import React, { useState } from 'react';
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
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Banknote,
  Check,
  CheckCircle2,
  ChevronDown,
  Info,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react-native';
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
  IconShieldAlert,
} from '@/design-system/components/BrickIcons';
import { cashierApi } from './api';

const QUICK_NOTE_TAGS = [
  'End of day closing',
  'Vault deposit',
  'Shift change handover',
  'Bank deposit handover',
  'Excess cash transfer',
];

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
  const [showReceiverModal, setShowReceiverModal] = useState(false);
  const [receiverSearch, setReceiverSearch] = useState('');
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [successData, setSuccessData] = useState<{
    transferredAmount: number;
    receiverName: string;
    senderName: string;
  } | null>(null);

  const receiverOptions = (staffQuery.data?.rows ?? []).filter(
    (u) => u.id !== sender?.userId
  );
  const selectedReceiver = receiverOptions.find((u) => u.id === receiver);

  const filteredReceivers = receiverOptions.filter((u) => {
    if (!receiverSearch.trim()) return true;
    const q = receiverSearch.toLowerCase();
    return (
      u.fullName.toLowerCase().includes(q) ||
      (u.mobile && u.mobile.includes(q)) ||
      (u.role?.name && u.role.name.toLowerCase().includes(q))
    );
  });

  const getInitials = (name?: string) => {
    if (!name) return 'ST';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1 && parts[0]) return parts[0].slice(0, 2).toUpperCase();
    if (parts[0] && parts[1]) return ((parts[0][0] ?? '') + (parts[1][0] ?? '')).toUpperCase();
    return parts[0]?.slice(0, 2).toUpperCase() || 'ST';
  };

  const executeHandover = async () => {
    const requested = Number(amount);
    if (!id || !receiver || !Number.isFinite(requested) || requested <= 0) {
      setMsg(
        t('cashier.handoverValidation', {
          defaultValue: 'Choose a recipient and enter a valid handover amount.',
        })
      );
      return;
    }
    if (receiver === sender?.userId) {
      setMsg(
        t('cashier.cannotHandoverSelf', {
          defaultValue: 'Sender and receiver cannot be the same person.',
        })
      );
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

      setSuccessData({
        transferredAmount: requested,
        receiverName: selectedReceiver?.fullName ?? 'Recipient Staff',
        senderName: sender?.user?.fullName ?? 'Cashier',
      });
      setSuccessModalVisible(true);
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
      setMsg(
        t('cashier.handoverValidation', {
          defaultValue: 'Select a recipient and enter a valid amount.',
        })
      );
      return;
    }
    if (requested > availableBalance) {
      setMsg(
        t('cashier.insufficientHandover', {
          defaultValue: `Handover cannot exceed available accountable cash (${formatCurrencyINR(
            availableBalance,
            locale
          )}).`,
        })
      );
      return;
    }
    setMsg(null);
    setShowConfirmModal(true);
  };

  return (
    <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
      {/* 1. Header */}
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

          {/* ========================================================================= */}
          {/* CARD 1: Handover Parties & Accountability Context */}
          {/* ========================================================================= */}
          <MotionView delay={30} duration={260} translateY={6}>
            <View style={styles.groupedCard}>
              <View style={styles.groupedCardHeader}>
                <View style={styles.groupedCardIconWrap}>
                  <Wallet size={16} color="#7C3AED" strokeWidth={2.2} />
                </View>
                <View style={styles.groupedCardHeaderMeta}>
                  <Text style={styles.groupedCardTitle}>
                    {t('cashier.partiesTitle', { defaultValue: '1. Handover Parties & Context' })}
                  </Text>
                  <Text style={styles.groupedCardSub}>
                    {t('cashier.partiesSub', {
                      defaultValue: 'Source cashier accountability & recipient assignment',
                    })}
                  </Text>
                </View>
              </View>

              {/* Source Cashier Profile Box */}
              <View style={styles.sourceCashierBox}>
                <View style={styles.sourceAvatar}>
                  <Text style={styles.sourceAvatarText}>
                    {getInitials(sender?.user?.fullName)}
                  </Text>
                </View>
                <View style={styles.sourceMeta}>
                  <View style={styles.sourceLabelRow}>
                    <Text style={styles.sourceTag}>
                      {t('cashier.handoverFrom', { defaultValue: 'DISBURSING CASHIER' })}
                    </Text>
                    <View style={styles.activeDotBadge}>
                      <View style={styles.activeDot} />
                      <Text style={styles.activeDotText}>Active</Text>
                    </View>
                  </View>
                  <Text style={styles.sourceName}>{sender?.user?.fullName ?? 'Cashier'}</Text>
                  <Text style={styles.sourcePlant}>
                    {sender?.user?.mobile ? `${sender.user.mobile} · ` : ''}
                    {sender?.plant?.name ?? 'Plant'}
                  </Text>
                </View>
              </View>

              {/* Accountable Cash in Hand Metric */}
              <View style={styles.balanceDisplayBox}>
                <View style={styles.balanceBoxLeft}>
                  <Text style={styles.balanceBoxLabel}>
                    {t('cashier.availableBalance', { defaultValue: 'Available Accountable Cash' })}
                  </Text>
                  <Text style={styles.balanceBoxAmount}>
                    {formatCurrencyINR(availableBalance, locale)}
                  </Text>
                </View>
                <View style={styles.balanceBoxBadge}>
                  <ShieldCheck size={14} color="#047857" />
                  <Text style={styles.balanceBoxBadgeText}>Verified</Text>
                </View>
              </View>

              {/* Inner Divider */}
              <View style={styles.cardInnerDivider} />

              {/* Received By Dropdown Trigger */}
              <View style={styles.fieldSection}>
                <View style={styles.fieldLabelRow}>
                  <Text style={styles.fieldLabel}>
                    {t('cashier.receivedBy', { defaultValue: 'RECEIVED BY (RECIPIENT)' })}
                  </Text>
                  <View style={styles.mandatoryBadge}>
                    <Text style={styles.mandatoryBadgeText}>Mandatory</Text>
                  </View>
                </View>

                {staffQuery.isLoading ? (
                  <View style={styles.dropdownLoadingTrigger}>
                    <ActivityIndicator size="small" color="#0D8A58" />
                    <Text style={styles.dropdownLoadingText}>
                      {t('common.loading', { defaultValue: 'Loading available staff...' })}
                    </Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    style={[
                      styles.dropdownTrigger,
                      !selectedReceiver && styles.dropdownTriggerEmpty,
                    ]}
                    onPress={() => {
                      setReceiverSearch('');
                      setShowReceiverModal(true);
                    }}
                  >
                    <View style={styles.dropdownTriggerLeft}>
                      <View
                        style={[
                          styles.dropdownAvatarWrap,
                          selectedReceiver
                            ? styles.dropdownAvatarWrapSelected
                            : styles.dropdownAvatarWrapEmpty,
                        ]}
                      >
                        {selectedReceiver ? (
                          <Text style={styles.dropdownAvatarText}>
                            {getInitials(selectedReceiver.fullName)}
                          </Text>
                        ) : (
                          <Users size={18} color="#64748B" />
                        )}
                      </View>
                      <View style={styles.dropdownTriggerMeta}>
                        <Text
                          style={[
                            styles.dropdownTriggerTitle,
                            !selectedReceiver && styles.dropdownTriggerTitleEmpty,
                          ]}
                          numberOfLines={1}
                        >
                          {selectedReceiver
                            ? selectedReceiver.fullName
                            : t('cashier.selectReceiverPlaceholder', {
                                defaultValue: 'Choose recipient staff member...',
                              })}
                        </Text>
                        <Text style={styles.dropdownTriggerSubtitle} numberOfLines={1}>
                          {selectedReceiver
                            ? `${selectedReceiver.role?.name ?? 'Staff'} · ${selectedReceiver.mobile || 'No phone'}`
                            : t('cashier.selectReceiverSub', {
                                defaultValue: 'Tap to pick authorized staff member',
                              })}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.chevronBox}>
                      <ChevronDown size={18} color="#64748B" strokeWidth={2.2} />
                    </View>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </MotionView>

          {/* ========================================================================= */}
          {/* CARD 2: Handover Amount & Details */}
          {/* ========================================================================= */}
          <MotionView delay={60} duration={260} translateY={6}>
            <View style={styles.groupedCard}>
              <View style={styles.groupedCardHeader}>
                <View style={[styles.groupedCardIconWrap, { backgroundColor: '#E0F2FE' }]}>
                  <Banknote size={16} color="#0284C7" strokeWidth={2.2} />
                </View>
                <View style={styles.groupedCardHeaderMeta}>
                  <Text style={styles.groupedCardTitle}>
                    {t('cashier.amountTitle', { defaultValue: '2. Handover Amount & Details' })}
                  </Text>
                  <Text style={styles.groupedCardSub}>
                    {t('cashier.amountSub', {
                      defaultValue: 'Specify physical cash amount & transfer notes',
                    })}
                  </Text>
                </View>
              </View>

              {/* Amount Input with Currency Badge */}
              <View style={styles.fieldSection}>
                <View style={styles.fieldLabelRow}>
                  <Text style={styles.fieldLabel}>
                    {t('expenses.amount', { defaultValue: 'HANDOVER AMOUNT' })}
                  </Text>
                  <Text style={styles.fieldLabelRight}>
                    Max: {formatCurrencyINR(availableBalance, locale)}
                  </Text>
                </View>

                <View style={styles.amountInputWrap}>
                  <View style={styles.currencyPrefixBox}>
                    <Text style={styles.currencyPrefixText}>₹</Text>
                  </View>
                  <TextInput
                    style={styles.amountInput}
                    value={amount}
                    onChangeText={setAmount}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    placeholderTextColor="#94A3B8"
                  />
                  {Boolean(amount) && (
                    <Pressable
                      style={styles.clearAmountBtn}
                      onPress={() => setAmount('')}
                      hitSlop={8}
                    >
                      <X size={16} color="#94A3B8" />
                    </Pressable>
                  )}
                </View>

                {/* Quick Presets Row */}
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

                  {['1000', '2000', '5000', '10000', '25000', '50000']
                    .filter((v) => Number(v) <= availableBalance)
                    .slice(0, 4)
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
                          +₹{Number(val).toLocaleString('en-IN')}
                        </Text>
                      </PressableMotion>
                    ))}
                </View>
              </View>

              {/* Inner Divider */}
              <View style={styles.cardInnerDivider} />

              {/* Remarks / Notes */}
              <View style={styles.fieldSection}>
                <Text style={styles.fieldLabel}>
                  {t('production.notes', { defaultValue: 'HANDOVER NOTES / REMARKS (OPTIONAL)' })}
                </Text>
                <TextInput
                  style={styles.textAreaInput}
                  value={remarks}
                  onChangeText={setRemarks}
                  placeholder={t('cashier.remarksPlaceholder', {
                    defaultValue: 'e.g. End of day plant cash handover to manager / owner',
                  })}
                  placeholderTextColor="#94A3B8"
                  multiline
                  numberOfLines={2}
                />

                {/* Quick Note Tags */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.quickTagsScroll}
                >
                  {QUICK_NOTE_TAGS.map((tag) => (
                    <PressableMotion
                      key={tag}
                      style={[
                        styles.quickTagChip,
                        remarks.includes(tag) && styles.quickTagChipActive,
                      ]}
                      scaleOnPress={0.96}
                      onPress={() => {
                        if (!remarks.trim()) {
                          setRemarks(tag);
                        } else if (!remarks.includes(tag)) {
                          setRemarks(`${remarks.trim()} - ${tag}`);
                        }
                      }}
                    >
                      <Text
                        style={[
                          styles.quickTagText,
                          remarks.includes(tag) && styles.quickTagTextActive,
                        ]}
                      >
                        {tag}
                      </Text>
                    </PressableMotion>
                  ))}
                </ScrollView>
              </View>

              {/* Audit Security Note */}
              <View style={styles.infoBox}>
                <Info size={16} color="#0D8A58" />
                <Text style={styles.infoBoxText}>
                  {t('cashier.handoverHelp', {
                    defaultValue:
                      'Moves accountable cash from this cashier desk. If the receiver has an active cashier account at this plant, BrickOps credits it automatically.',
                  })}
                </Text>
              </View>
            </View>
          </MotionView>

          {/* Action Button */}
          <View style={styles.bottomActionContainer}>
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
              <Send size={18} color="#FFFFFF" />
              <Text style={styles.submitButtonText}>
                {t('cashier.handoverSubmit', { defaultValue: 'Complete Cash Handover' })}
              </Text>
            </PressableMotion>
          </View>

          <BrickBrandFooter delay={80} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ========================================================================= */}
      {/* 3. Slide-Up Bottom Sheet Modal: Receiver Selection */}
      {/* ========================================================================= */}
      <Modal
        visible={showReceiverModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowReceiverModal(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setShowReceiverModal(false)} />
          <View style={styles.modalContainer}>
            <View style={styles.modalHandleBar} />
            <View style={styles.modalHeaderRow}>
              <View style={styles.modalHeaderLeft}>
                <View style={styles.modalHeaderIconWrap}>
                  <UserCheck size={18} color="#0D8A58" strokeWidth={2.2} />
                </View>
                <View>
                  <Text style={styles.modalTitle}>
                    {t('cashier.selectReceiverModalTitle', { defaultValue: 'Select Recipient Staff' })}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    {t('cashier.selectReceiverModalSub', {
                      defaultValue: 'Choose active staff member receiving accountable cash',
                    })}
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.modalCloseBtn}
                onPress={() => setShowReceiverModal(false)}
                hitSlop={10}
              >
                <X size={18} color="#64748B" />
              </Pressable>
            </View>

            {/* Search Box */}
            {receiverOptions.length > 3 && (
              <View style={styles.modalSearchWrap}>
                <Search size={16} color="#94A3B8" />
                <TextInput
                  style={styles.modalSearchInput}
                  value={receiverSearch}
                  onChangeText={setReceiverSearch}
                  placeholder={t('common.searchStaff', { defaultValue: 'Search staff by name, mobile, role...' })}
                  placeholderTextColor="#94A3B8"
                  autoCorrect={false}
                />
                {Boolean(receiverSearch) && (
                  <Pressable onPress={() => setReceiverSearch('')} hitSlop={6}>
                    <X size={15} color="#94A3B8" />
                  </Pressable>
                )}
              </View>
            )}

            {/* Staff List */}
            <ScrollView
              style={styles.modalListScroll}
              contentContainerStyle={styles.modalListContent}
              showsVerticalScrollIndicator={false}
            >
              {filteredReceivers.length === 0 ? (
                <View style={styles.modalEmptyState}>
                  <Users size={32} color="#CBD5E1" />
                  <Text style={styles.modalEmptyText}>
                    {receiverSearch
                      ? t('cashier.noMatchingStaff', { defaultValue: 'No matching staff members found.' })
                      : t('cashier.noOtherStaff', { defaultValue: 'No other active staff members at this plant.' })}
                  </Text>
                </View>
              ) : (
                filteredReceivers.map((u) => {
                  const isSelected = u.id === receiver;
                  return (
                    <PressableMotion
                      key={u.id}
                      style={[
                        styles.receiverItemCard,
                        isSelected && styles.receiverItemCardSelected,
                      ]}
                      scaleOnPress={0.98}
                      onPress={() => {
                        setReceiver(u.id);
                        setShowReceiverModal(false);
                      }}
                    >
                      <View style={styles.receiverItemLeft}>
                        <View
                          style={[
                            styles.receiverAvatar,
                            isSelected && styles.receiverAvatarSelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.receiverAvatarText,
                              isSelected && styles.receiverAvatarTextSelected,
                            ]}
                          >
                            {getInitials(u.fullName)}
                          </Text>
                        </View>
                        <View style={styles.receiverItemMeta}>
                          <Text
                            style={[
                              styles.receiverItemName,
                              isSelected && styles.receiverItemNameSelected,
                            ]}
                            numberOfLines={1}
                          >
                            {u.fullName}
                          </Text>
                          <Text style={styles.receiverItemSub}>
                            {u.role?.name ?? 'Staff'} {u.mobile ? `· ${u.mobile}` : ''}
                          </Text>
                        </View>
                      </View>

                      {isSelected ? (
                        <View style={styles.selectedCheckPill}>
                          <Check size={12} color="#0D8A58" strokeWidth={3} />
                          <Text style={styles.selectedCheckText}>Selected</Text>
                        </View>
                      ) : (
                        <View style={styles.selectArrowCircle}>
                          <ArrowRight size={14} color="#94A3B8" />
                        </View>
                      )}
                    </PressableMotion>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ========================================================================= */}
      {/* 4. Full Screen Loading Overlay During Handover Submission */}
      {/* ========================================================================= */}
      <Modal visible={busy} transparent animationType="fade" statusBarTranslucent>
        <View style={styles.fullScreenLoadingBackdrop}>
          <View style={styles.fullScreenLoadingCard}>
            <View style={styles.loadingSpinnerCircle}>
              <ActivityIndicator size="large" color="#0D8A58" />
            </View>
            <Text style={styles.fullScreenLoadingTitle}>
              {t('cashier.processingHandover', { defaultValue: 'Processing Cash Handover...' })}
            </Text>
            <Text style={styles.fullScreenLoadingSubtitle}>
              {t('cashier.processingHandoverSub', {
                defaultValue: 'Transferring physical cash & synchronizing plant ledger',
              })}
            </Text>
          </View>
        </View>
      </Modal>

      {/* ========================================================================= */}
      {/* 5. Pre-Submission Confirmation Modal */}
      {/* ========================================================================= */}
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

      {/* ========================================================================= */}
      {/* 6. Post-Submission Success Celebration Modal */}
      {/* ========================================================================= */}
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
        variant="success"
        title={t('cashier.handoverSuccessTitle', { defaultValue: 'Cash Handover Completed' })}
        subtitle={t('cashier.handoverSuccessSubtitle', {
          defaultValue: 'Physical cash transfer successfully recorded & updated',
        })}
        message={t('cashier.handoverSuccessMessage', {
          defaultValue:
            'The accountable cash balance has been transferred and ledger balances updated in real time.',
        })}
        highlightLabel={t('cashier.transferredAmountLabel', { defaultValue: 'Transferred Amount' })}
        highlightAmount={formatCurrencyINR(successData?.transferredAmount ?? 0, locale)}
        highlightRows={[
          {
            label: t('cashier.handoverFrom', { defaultValue: 'From Cashier' }),
            value: successData?.senderName ?? 'Cashier',
          },
          {
            label: t('cashier.receivedBy', { defaultValue: 'Handed Over To' }),
            value: successData?.receiverName ?? 'Recipient Staff',
          },
        ]}
        confirmText={t('common.done', { defaultValue: 'Done' })}
        cancelable={false}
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
    padding: 16,
    gap: 14,
    paddingBottom: 40,
  },
  msgBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  msgText: {
    flex: 1,
    fontSize: 13,
    color: '#991B1B',
    fontWeight: '600',
    lineHeight: 18,
  },

  // Grouped Cards Layout
  groupedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    gap: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  groupedCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  groupedCardIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F5F3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupedCardHeaderMeta: {
    flex: 1,
  },
  groupedCardTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  groupedCardSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  cardInnerDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginHorizontal: -4,
  },

  // Source Cashier Box
  sourceCashierBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAF5FF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F3E8FF',
    padding: 12,
    gap: 12,
  },
  sourceAvatar: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sourceAvatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#7C3AED',
  },
  sourceMeta: {
    flex: 1,
  },
  sourceLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  sourceTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#7C3AED',
    letterSpacing: 0.4,
  },
  activeDotBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  activeDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#16A34A',
  },
  activeDotText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#15803D',
  },
  sourceName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#1E1B4B',
  },
  sourcePlant: {
    fontSize: 11.5,
    color: '#6B7280',
    marginTop: 1,
  },

  // Available Balance Box
  balanceDisplayBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0FDF4',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCFCE7',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  balanceBoxLeft: {
    gap: 2,
  },
  balanceBoxLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#047857',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  balanceBoxAmount: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0D8A58',
    letterSpacing: -0.4,
  },
  balanceBoxBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  balanceBoxBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#047857',
  },

  // Field Section & Dropdown Trigger
  fieldSection: {
    gap: 7,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  fieldLabelRight: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0D8A58',
  },
  mandatoryBadge: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  mandatoryBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#DC2626',
    textTransform: 'uppercase',
  },

  dropdownLoadingTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 14,
  },
  dropdownLoadingText: {
    fontSize: 12.5,
    color: '#64748B',
  },

  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  dropdownTriggerEmpty: {
    borderColor: '#E2E8F0',
  },
  dropdownTriggerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  dropdownAvatarWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownAvatarWrapSelected: {
    backgroundColor: '#E8F8F0',
  },
  dropdownAvatarWrapEmpty: {
    backgroundColor: '#F1F5F9',
  },
  dropdownAvatarText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0D8A58',
  },
  dropdownTriggerMeta: {
    flex: 1,
  },
  dropdownTriggerTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  dropdownTriggerTitleEmpty: {
    color: '#64748B',
    fontWeight: '500',
  },
  dropdownTriggerSubtitle: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  chevronBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },

  // Amount Input
  amountInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    overflow: 'hidden',
  },
  currencyPrefixBox: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#F1F5F9',
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
  },
  currencyPrefixText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0D8A58',
  },
  amountInput: {
    flex: 1,
    fontSize: 19,
    fontWeight: '800',
    color: '#0F172A',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  clearAmountBtn: {
    padding: 10,
  },

  // Preset Buttons
  presetButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  presetBtn: {
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  presetBtnActive: {
    backgroundColor: '#E8F8F0',
    borderColor: '#A7F3D0',
  },
  presetBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
  },
  presetBtnTextActive: {
    color: '#0D8A58',
  },
  fullBalancePresetBtn: {
    backgroundColor: '#EDE9FE',
    borderColor: '#DDD6FE',
  },
  fullBalancePresetBtnActive: {
    backgroundColor: '#7C3AED',
    borderColor: '#6D28D9',
  },
  fullBalancePresetText: {
    color: '#6D28D9',
  },
  fullBalancePresetTextActive: {
    color: '#FFFFFF',
  },

  // Remarks Textarea
  textAreaInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 10,
    fontSize: 13,
    color: '#0F172A',
    minHeight: 56,
    textAlignVertical: 'top',
  },
  quickTagsScroll: {
    gap: 6,
    paddingVertical: 2,
  },
  quickTagChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  quickTagChipActive: {
    backgroundColor: '#E8F8F0',
    borderColor: '#A7F3D0',
  },
  quickTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  quickTagTextActive: {
    color: '#0D8A58',
  },

  // Info Box
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    borderRadius: 12,
    padding: 10,
    gap: 8,
  },
  infoBoxText: {
    flex: 1,
    fontSize: 11.5,
    color: '#047857',
    lineHeight: 16,
  },

  // Submit Button
  bottomActionContainer: {
    paddingTop: 4,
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
    shadowRadius: 10,
    elevation: 4,
  },
  submitButtonDisabled: {
    backgroundColor: '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitButtonText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    maxHeight: '80%',
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 20,
  },
  modalHandleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  modalHeaderIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  modalCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 10,
    paddingHorizontal: 12,
    gap: 8,
  },
  modalSearchInput: {
    flex: 1,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
  },
  modalListScroll: {
    maxHeight: 380,
  },
  modalListContent: {
    padding: 16,
    gap: 8,
  },
  modalEmptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    gap: 8,
  },
  modalEmptyText: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
  },
  receiverItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 12,
  },
  receiverItemCardSelected: {
    borderColor: '#0D8A58',
    backgroundColor: '#F0FDF4',
  },
  receiverItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  receiverAvatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiverAvatarSelected: {
    backgroundColor: '#0D8A58',
  },
  receiverAvatarText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#475569',
  },
  receiverAvatarTextSelected: {
    color: '#FFFFFF',
  },
  receiverItemMeta: {
    flex: 1,
  },
  receiverItemName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#0F172A',
  },
  receiverItemNameSelected: {
    color: '#0D8A58',
    fontWeight: '800',
  },
  receiverItemSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  selectedCheckPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  selectedCheckText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0D8A58',
  },
  selectArrowCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Full Screen Loading Styles
  fullScreenLoadingBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  fullScreenLoadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 12,
    width: '100%',
    maxWidth: 320,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 25,
  },
  loadingSpinnerCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  fullScreenLoadingTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  fullScreenLoadingSubtitle: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
});
