import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/design-system/components/Screen';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import {
  IconShieldAlert,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { BrickConfirmModal } from '@/design-system/components/BrickConfirmModal';
import { ApiRequestError } from '@/core/api/client';
import { customersApi } from './api';

export function CustomerReversalScreen() {
  const { t } = useTranslation();
  const { id, kind, targetId } = useLocalSearchParams<{
    id: string;
    kind: 'payment' | 'settlement';
    targetId: string;
  }>();
  const qc = useQueryClient();

  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const reverse = async () => {
    if (!id || !targetId || reason.trim().length < 2) {
      setMsg(t('customers.reasonRequired', { defaultValue: 'Please enter a valid reason for reversal (minimum 2 characters).' }));
      return;
    }

    setBusy(true);
    setMsg(null);

    try {
      if (kind === 'settlement') {
        await customersApi.reverseSettlement(targetId, reason.trim());
      } else {
        await customersApi.reversePayment(targetId, id, reason.trim());
      }
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['customers'] }),
        qc.invalidateQueries({ queryKey: ['reports'] }),
      ]);
      setShowConfirmModal(false);
      router.back();
    } catch (e) {
      setShowConfirmModal(false);
      setMsg(e instanceof ApiRequestError ? e.detail.message : t('customers.reverseFailed', { defaultValue: 'Could not reverse entry. Please retry.' }));
    } finally {
      setBusy(false);
    }
  };

  const confirm = () => {
    if (reason.trim().length < 2) {
      setMsg(t('customers.reasonRequired', { defaultValue: 'Please enter a valid reason for reversal (minimum 2 characters).' }));
      return;
    }

    setShowConfirmModal(true);
  };

  const entryTypeLabel = kind === 'settlement' ? 'Advance Settlement' : 'Customer Payment Receipt';

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={t('customers.reverse', { defaultValue: 'Reverse Entry' })}
          subtitle={`Audit reversal for ${entryTypeLabel}`}
          illustration={<PeopleHeaderIllustration width={120} height={96} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            style={s.scrollView}
            contentContainerStyle={s.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* 2. Caution Warning Banner */}
            <MotionView delay={30} duration={240} translateY={4}>
              <View style={s.cautionCard}>
                <View style={s.cautionHeaderRow}>
                  <View style={s.cautionIconCircle}>
                    <IconShieldAlert size={20} color="#DC2626" />
                  </View>
                  <Text style={s.cautionTitle}>Audited Financial Reversal</Text>
                </View>
                <Text style={s.cautionText}>
                  Reversing this transaction will restore the customer’s previous balance in the ledger. An immutable audit trail entry with your reason and timestamp will be logged.
                </Text>
              </View>
            </MotionView>

            {/* 3. Transaction Details Overview Card */}
            <MotionView delay={50} duration={240} translateY={4}>
              <View style={s.detailsCard}>
                <Text style={s.detailsSectionTitle}>Transaction Target</Text>

                <View style={s.detailRow}>
                  <Text style={s.detailLabel}>Type</Text>
                  <Text style={s.detailValue}>{entryTypeLabel}</Text>
                </View>

                <View style={s.detailRow}>
                  <Text style={s.detailLabel}>Target Ref ID</Text>
                  <Text style={s.detailValueRef} numberOfLines={1}>
                    {targetId}
                  </Text>
                </View>
              </View>
            </MotionView>

            {/* 4. Reason for Reversal Input */}
            <MotionView delay={70} duration={240} translateY={4}>
              <View style={s.inputCard}>
                <Text style={s.inputLabel}>
                  Reason for Reversal <Text style={s.requiredStar}>*</Text>
                </Text>
                <TextInput
                  style={s.reasonInput}
                  placeholder="e.g. Cheque bounced / Payment entered by mistake / Wrong amount credited…"
                  placeholderTextColor="#94A3B8"
                  value={reason}
                  onChangeText={(v) => {
                    setReason(v);
                    if (msg) setMsg(null);
                  }}
                  multiline
                  numberOfLines={4}
                  autoFocus={true}
                />
                <Text style={s.fieldHint}>Minimum 2 characters required for audit tracking.</Text>
              </View>
            </MotionView>

            {/* Error Message */}
            {msg && (
              <View style={s.errorBanner}>
                <IconShieldAlert size={16} color="#DC2626" />
                <Text style={s.errorBannerText}>{msg}</Text>
              </View>
            )}

            {/* 5. Danger Action CTA */}
            <View style={s.actionFooter}>
              <PressableMotion
                scaleOnPress={0.97}
                style={[s.reverseButton, (busy || reason.trim().length < 2) && s.reverseButtonDisabled]}
                onPress={confirm}
                disabled={busy}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={s.reverseButtonText}>
                    {t('customers.reverse', { defaultValue: 'Confirm Reversal' })}
                  </Text>
                )}
              </PressableMotion>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>

        <BrickConfirmModal
          visible={showConfirmModal}
          onClose={() => setShowConfirmModal(false)}
          onConfirm={reverse}
          loading={busy}
          variant="danger"
          title={t('customers.reverse', { defaultValue: 'Confirm Reversal' })}
          subtitle={`Audit reversal for ${entryTypeLabel}`}
          message="This creates a controlled financial reversal. The customer's ledger balance will be restored and an immutable audit log will be created."
          highlightLabel="Transaction Target"
          highlightBadge={kind === 'settlement' ? 'SETTLEMENT' : 'PAYMENT RECEIPT'}
          highlightRows={[
            { label: 'Target Reference', value: targetId || '-' },
            { label: 'Audit Reason', value: reason.trim() },
          ]}
          noticeText="Reversals cannot be undone once committed to the ledger."
          noticeType="warning"
          confirmText="Yes, Confirm Reversal"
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
    padding: 0,
    backgroundColor: '#F8FAFC',
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 40,
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
    gap: 12,
  },

  /* Caution Card */
  cautionCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 16,
    gap: 8,
  },
  cautionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cautionIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cautionTitle: {
    color: '#991B1B',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  cautionText: {
    color: '#B91C1C',
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '500',
  },

  /* Details Card */
  detailsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
    gap: 10,
  },
  detailsSectionTitle: {
    color: '#07152F',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  detailLabel: {
    color: '#64748B',
    fontSize: 12.5,
    fontWeight: '600',
  },
  detailValue: {
    color: '#07152F',
    fontSize: 13,
    fontWeight: '800',
  },
  detailValueRef: {
    color: '#475569',
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    maxWidth: 180,
  },

  /* Input Card */
  inputCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.07)',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 2,
    gap: 8,
  },
  inputLabel: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '800',
  },
  requiredStar: {
    color: '#DC2626',
  },
  reasonInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    fontSize: 13.5,
    color: '#07152F',
    minHeight: 88,
    textAlignVertical: 'top',
  },
  fieldHint: {
    color: '#94A3B8',
    fontSize: 11,
  },

  /* Error Banner */
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 8,
  },
  errorBannerText: {
    color: '#B91C1C',
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },

  /* Actions */
  actionFooter: {
    marginTop: 8,
    marginBottom: 24,
  },
  reverseButton: {
    backgroundColor: '#DC2626',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 3,
  },
  reverseButtonDisabled: {
    opacity: 0.5,
  },
  reverseButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.1,
  },
});
