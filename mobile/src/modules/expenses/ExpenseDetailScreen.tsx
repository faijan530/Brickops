import React, { useState } from 'react';
import * as Crypto from 'expo-crypto';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAppStore } from '@/core/state/app-store';
import { formatCurrencyINR, formatDate, type SupportedLocale } from '@/core/i18n';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import {
  ShimmerProvider,
  SkeletonBox,
} from '@/design-system/components/BrickSkeleton';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  AccountsHeaderIllustration,
  IconCheck,
  IconClock,
  IconExpensesReceipt,
  IconShieldAlert,
} from '@/design-system/components/BrickIcons';
import { BrickConfirmModal } from '@/design-system/components/BrickConfirmModal';
import { expensesApi } from './api';
import { getCategoryVisual, getPaymentMethodInfo } from './model';
import { CategoryLucideIcon, PaymentMethodLucideIcon } from './ExpenseIcons';

export function ExpenseDetailScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const locale = (useAppStore((s) => s.locale) ?? 'en-IN') as SupportedLocale;
  const qc = useQueryClient();

  const [msg, setMsg] = useState<{ text: string; type: 'error' | 'success' } | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const query = useQuery({
    queryKey: ['expenses', 'detail', id],
    queryFn: () => expensesApi.get(id!),
    enabled: Boolean(id),
  });

  const cancel = async () => {
    if (!id) return;
    setCancelling(true);
    setMsg(null);
    try {
      await expensesApi.cancel(id, Crypto.randomUUID());
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['expenses'] }),
        qc.invalidateQueries({ queryKey: ['reports'] }),
        qc.invalidateQueries({ queryKey: ['cashiers'] }),
      ]);
      setShowConfirmModal(false);
      setMsg({
        text: t('expenses.cancelled', { defaultValue: 'Expense cancelled successfully.' }),
        type: 'success',
      });
    } catch {
      setShowConfirmModal(false);
      setMsg({
        text: t('expenses.cancelFailed', { defaultValue: 'Expense could not be cancelled.' }),
        type: 'error',
      });
    } finally {
      setCancelling(false);
    }
  };

  const confirmCancel = () => {
    setShowConfirmModal(true);
  };

  const e = query.data;
  const categoryName = e?.category?.name ?? t('expenses.expense', { defaultValue: 'Expense' });
  const visual = getCategoryVisual(categoryName);
  const methodInfo = getPaymentMethodInfo(e?.paymentMethod);
  const isCancelled = e?.status === 'CANCELLED';

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={categoryName}
          subtitle={`Voucher #${id ? id.slice(0, 8).toUpperCase() : ''} · Details`}
          illustration={<AccountsHeaderIllustration width={120} height={96} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <ScrollView
          style={s.scrollView}
          contentContainerStyle={s.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Feedback Message */}
          {msg ? (
            <MotionView delay={0} duration={200} translateY={-4}>
              <View
                style={[
                  s.msgBanner,
                  msg.type === 'error' ? s.msgBannerError : s.msgBannerSuccess,
                ]}
              >
                {msg.type === 'error' ? (
                  <IconShieldAlert size={18} color="#DC2626" />
                ) : (
                  <IconCheck size={18} color="#0D8A58" />
                )}
                <Text
                  style={[
                    s.msgText,
                    msg.type === 'error' ? s.msgTextError : s.msgTextSuccess,
                  ]}
                >
                  {msg.text}
                </Text>
              </View>
            </MotionView>
          ) : null}

          {query.isLoading ? (
            <ShimmerProvider>
              <View style={s.skeletonStack}>
                <SkeletonBox width="100%" height={140} borderRadius={16} />
                <SkeletonBox width="100%" height={180} borderRadius={16} />
                <SkeletonBox width="100%" height={80} borderRadius={16} />
              </View>
            </ShimmerProvider>
          ) : query.isError || !e ? (
            <View style={s.errorCard}>
              <View style={s.errorIconCircle}>
                <IconShieldAlert size={28} color="#DC2626" />
              </View>
              <Text style={s.errorTitle}>Could not load voucher</Text>
              <Text style={s.errorDesc}>
                {t('expenses.loadFailed', {
                  defaultValue: 'Expense voucher details could not be found.',
                })}
              </Text>
              <PressableMotion
                scaleOnPress={0.96}
                style={s.retryBtn}
                onPress={() => void query.refetch()}
              >
                <Text style={s.retryBtnText}>Retry</Text>
              </PressableMotion>
            </View>
          ) : (
            <>
              {/* 2. Hero Voucher Amount Card */}
              <MotionView delay={30} duration={240} translateY={4}>
                <View style={[s.heroCard, isCancelled && s.heroCardCancelled]}>
                  <View style={s.heroTopRow}>
                    <View style={[s.categoryIconTile, { backgroundColor: visual.bgColor }]}>
                      <CategoryLucideIcon iconName={visual.iconName} size={22} color={visual.textColor} strokeWidth={2} />
                    </View>
                    <View style={s.heroMetaCol}>
                      <Text style={s.categoryTitle} numberOfLines={1}>
                        {categoryName}
                      </Text>
                      <Text style={s.voucherIdText}>
                        ID: {e.id.slice(0, 12)}…
                      </Text>
                    </View>
                    <View
                      style={[
                        s.statusPill,
                        isCancelled ? s.statusPillCancelled : s.statusPillActive,
                      ]}
                    >
                      <Text
                        style={[
                          s.statusPillText,
                          isCancelled ? s.statusTextCancelled : s.statusTextActive,
                        ]}
                      >
                        {e.status}
                      </Text>
                    </View>
                  </View>

                  <View style={s.heroDivider} />

                  <View style={s.amountSection}>
                    <Text style={s.amountLabel}>EXPENSE AMOUNT</Text>
                    <Text
                      style={[
                        s.amountValue,
                        isCancelled && s.amountValueCancelled,
                      ]}
                    >
                      {formatCurrencyINR(Number(e.amount), locale)}
                    </Text>
                  </View>
                </View>
              </MotionView>

              {/* 3. Transaction Details Card */}
              <MotionView delay={50} duration={240} translateY={4}>
                <View style={s.detailsCard}>
                  <Text style={s.detailsCardTitle}>Voucher Details</Text>

                  <View style={s.detailRow}>
                    <Text style={s.detailLabel}>Expense Date</Text>
                    <Text style={s.detailValue}>
                      {formatDate(e.expenseDate, locale)}
                    </Text>
                  </View>

                  <View style={s.detailDivider} />

                  <View style={s.detailRow}>
                    <Text style={s.detailLabel}>Payment Method</Text>
                    <View style={s.methodBadge}>
                      <PaymentMethodLucideIcon iconName={methodInfo.iconName} size={14} color="#64748B" strokeWidth={2} />
                      <Text style={s.methodBadgeText}>{methodInfo.label}</Text>
                    </View>
                  </View>

                  {e.plant?.name && (
                    <>
                      <View style={s.detailDivider} />
                      <View style={s.detailRow}>
                        <Text style={s.detailLabel}>Plant / Kiln</Text>
                        <Text style={s.detailValue}>{e.plant.name}</Text>
                      </View>
                    </>
                  )}

                  {e.createdByUser?.fullName && (
                    <>
                      <View style={s.detailDivider} />
                      <View style={s.detailRow}>
                        <Text style={s.detailLabel}>Recorded By</Text>
                        <Text style={s.detailValue}>{e.createdByUser.fullName}</Text>
                      </View>
                    </>
                  )}

                  {e.paymentTimestamp && (
                    <>
                      <View style={s.detailDivider} />
                      <View style={s.detailRow}>
                        <Text style={s.detailLabel}>Payment Timestamp</Text>
                        <Text style={s.detailValue}>
                          {formatDate(e.paymentTimestamp, locale)}
                        </Text>
                      </View>
                    </>
                  )}

                  {e.notes ? (
                    <>
                      <View style={s.detailDivider} />
                      <View style={s.notesBox}>
                        <Text style={s.notesBoxLabel}>Notes & Remarks:</Text>
                        <Text style={s.notesBoxText}>{e.notes}</Text>
                      </View>
                    </>
                  ) : null}
                </View>
              </MotionView>

              {/* 4. Linked Ledgers Section (if present) */}
              {(e.ledgers ?? []).length > 0 && (
                <MotionView delay={70} duration={240} translateY={4}>
                  <View style={s.detailsCard}>
                    <Text style={s.detailsCardTitle}>Linked Audit Ledgers</Text>
                    {(e.ledgers ?? []).map((ledger, idx) => (
                      <View key={ledger.id || idx} style={s.ledgerItem}>
                        <View style={s.ledgerLeft}>
                          <View style={s.ledgerIconTile}>
                            <IconExpensesReceipt size={14} color="#1E6E4E" />
                          </View>
                          <View>
                            <Text style={s.ledgerType}>{ledger.ledgerType}</Text>
                            <Text style={s.ledgerDate}>
                              {formatDate(ledger.createdAt, locale)}
                            </Text>
                          </View>
                        </View>
                        <Text style={s.ledgerAmount}>
                          {formatCurrencyINR(Number(ledger.amount), locale)}
                        </Text>
                      </View>
                    ))}
                  </View>
                </MotionView>
              )}

              {/* 5. Cancellation Action / Cancelled Notice */}
              <MotionView delay={90} duration={240} translateY={4}>
                {e.status === 'ACTIVE' ? (
                  <View style={s.actionCard}>
                    <Text style={s.actionCardTitle}>Voucher Management</Text>
                    <Text style={s.actionCardSub}>
                      Reversing this voucher marks it as cancelled and automatically restores any linked cashier balance.
                    </Text>
                    <PressableMotion
                      scaleOnPress={0.97}
                      style={[s.cancelBtn, cancelling && s.cancelBtnDisabled]}
                      onPress={confirmCancel}
                      disabled={cancelling}
                    >
                      <IconShieldAlert size={16} color="#DC2626" />
                      <Text style={s.cancelBtnText}>
                        {cancelling ? 'Reversing…' : t('expenses.cancel', { defaultValue: 'Cancel / Reverse Expense' })}
                      </Text>
                    </PressableMotion>
                  </View>
                ) : (
                  <View style={s.cancelledNoticeBox}>
                    <IconClock size={18} color="#64748B" />
                    <Text style={s.cancelledNoticeText}>
                      This expense voucher is cancelled. Its financial effect has been reversed in the ledger.
                    </Text>
                  </View>
                )}
              </MotionView>
            </>
          )}

          <View style={s.bottomSpacer} />
        </ScrollView>

        <BrickConfirmModal
          visible={showConfirmModal}
          onClose={() => setShowConfirmModal(false)}
          onConfirm={cancel}
          loading={cancelling}
          variant="danger"
          title={t('expenses.cancel', { defaultValue: 'Cancel / Reverse Expense' })}
          subtitle={`Expense Voucher #${id ? id.slice(0, 8).toUpperCase() : ''}`}
          message="This creates the server-controlled expense reversal and restores linked cashier accountability."
          highlightAmount={e?.amount != null ? formatCurrencyINR(Number(e.amount), locale) : undefined}
          highlightLabel="Expense Amount"
          highlightBadge={categoryName}
          highlightRows={[
            { label: 'Category', value: categoryName },
            { label: 'Payment Mode', value: methodInfo.label },
          ]}
          noticeText="Reversing this expense will automatically adjust the cash register and financial records."
          noticeType="warning"
          confirmText="Yes, Reverse Expense"
          cancelText="Cancel"
        />
      </Screen>
    </View>
  );
}

const s = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#C8EAD9',
  },
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
    backgroundColor: '#F8FAFC',
    flex: 1,
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
  },
  msgBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 12,
    gap: 8,
  },
  msgBannerError: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  msgBannerSuccess: {
    backgroundColor: '#E8F8F0',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  msgText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  msgTextError: {
    color: '#991B1B',
  },
  msgTextSuccess: {
    color: '#065F46',
  },
  skeletonStack: {
    gap: 12,
    marginTop: 8,
  },
  errorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    marginTop: 16,
  },
  errorIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#991B1B',
    marginBottom: 6,
  },
  errorDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#1E6E4E',
    borderRadius: 10,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  heroCardCancelled: {
    backgroundColor: '#FAFAFA',
    borderColor: '#E5E7EB',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryIconTile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  categoryEmoji: {
    fontSize: 20,
  },
  heroMetaCol: {
    flex: 1,
  },
  categoryTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  voucherIdText: {
    fontSize: 11.5,
    color: '#94A3B8',
    fontWeight: '500',
    marginTop: 1,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusPillActive: {
    backgroundColor: '#ECFDF5',
  },
  statusPillCancelled: {
    backgroundColor: '#FEE2E2',
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  statusTextActive: {
    color: '#047857',
  },
  statusTextCancelled: {
    color: '#DC2626',
  },
  heroDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 14,
  },
  amountSection: {
    alignItems: 'flex-start',
  },
  amountLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  amountValue: {
    fontSize: 28,
    fontWeight: '900',
    color: '#07152F',
    letterSpacing: -0.5,
  },
  amountValueCancelled: {
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  detailsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  detailsCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 12,
    letterSpacing: -0.1,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  detailLabel: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 13.5,
    color: '#0F172A',
    fontWeight: '700',
  },
  detailDivider: {
    height: 1,
    backgroundColor: '#F8FAFC',
    marginVertical: 8,
  },
  methodBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  methodBadgeEmoji: {
    fontSize: 12,
  },
  methodBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  notesBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    marginTop: 4,
  },
  notesBoxLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 3,
  },
  notesBoxText: {
    fontSize: 12.5,
    color: '#334155',
    lineHeight: 18,
  },
  ledgerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  ledgerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ledgerIconTile: {
    width: 28,
    height: 28,
    borderRadius: 7,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ledgerType: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E293B',
  },
  ledgerDate: {
    fontSize: 10.5,
    color: '#94A3B8',
  },
  ledgerAmount: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  actionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FEE2E2',
    marginBottom: 12,
  },
  actionCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#991B1B',
    marginBottom: 4,
  },
  actionCardSub: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
    marginBottom: 12,
  },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    height: 46,
    borderRadius: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  cancelBtnDisabled: {
    opacity: 0.6,
  },
  cancelBtnText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '700',
  },
  cancelledNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cancelledNoticeText: {
    flex: 1,
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
  },
  bottomSpacer: {
    height: 32,
  },
});
