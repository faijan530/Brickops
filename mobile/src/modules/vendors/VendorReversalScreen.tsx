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
import { vendorsApi } from './api';

export function VendorReversalScreen() {
  const { t } = useTranslation();
  const { kind, targetId } = useLocalSearchParams<{
    id?: string;
    kind: 'payment' | 'settlement';
    targetId: string;
  }>();
  const qc = useQueryClient();

  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const reverse = async () => {
    if (!targetId || reason.trim().length < 2) {
      setMsg(t('vendors.reasonRequired', { defaultValue: 'Please enter a valid reversal reason (min 2 characters).' }));
      return;
    }

    setBusy(true);
    setMsg(null);

    try {
      if (kind === 'settlement') {
        await vendorsApi.reverseSettlement(targetId, reason.trim());
      } else {
        await vendorsApi.reversePayment(targetId, reason.trim());
      }
      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['vendors'] }),
        qc.invalidateQueries({ queryKey: ['reports'] }),
      ]);
      setShowConfirmModal(false);
      router.back();
    } catch (e) {
      setShowConfirmModal(false);
      setMsg(e instanceof ApiRequestError ? e.detail.message : t('vendors.reverseFailed', { defaultValue: 'Could not reverse this entry.' }));
    } finally {
      setBusy(false);
    }
  };

  const confirm = () => {
    if (reason.trim().length < 2) {
      setMsg(t('vendors.reasonRequired', { defaultValue: 'Please enter a valid reversal reason (min 2 characters).' }));
      return;
    }

    setShowConfirmModal(true);
  };

  const entryTypeLabel = kind === 'settlement' ? 'Advance Settlement' : 'Vendor Payment';

  return (
    <View style={s.outerContainer}>
      <Screen scroll={false} style={s.screenSafeArea} contentStyle={s.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={t('vendors.reverse', { defaultValue: 'Reverse Entry' })}
          subtitle={`Audit reversal for ${entryTypeLabel}`}
          illustration={<PeopleHeaderIllustration width={120} height={96} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={s.keyboardView}
        >
          <ScrollView
            style={s.scrollView}
            contentContainerStyle={s.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Cautionary Callout */}
            <MotionView delay={30} duration={240} translateY={4}>
              <View style={s.cautionCard}>
                <View style={s.cautionHeaderRow}>
                  <IconShieldAlert size={20} color="#B91C1C" />
                  <Text style={s.cautionTitle}>Controlled Financial Reversal</Text>
                </View>
                <Text style={s.cautionText}>
                  {t('vendors.reverseHelp', {
                    defaultValue:
                      'The original entry is retained for audit trails. A balancing reversal entry will be posted to the vendor account ledger immediately.',
                  })}
                </Text>
              </View>
            </MotionView>

            {/* Reversal Form Section */}
            <MotionView delay={60} duration={240} translateY={4}>
              <View style={s.formCard}>
                <Text style={s.inputLabel}>
                  {t('vendors.reason', { defaultValue: 'Reversal Reason & Justification' })}{' '}
                  <Text style={s.requiredAsterisk}>*</Text>
                </Text>

                <TextInput
                  style={[s.textInput, s.multilineInput]}
                  placeholder="e.g. Duplicate voucher entry / Incorrect amount paid"
                  placeholderTextColor="#94A3B8"
                  value={reason}
                  onChangeText={(v) => {
                    setReason(v);
                    if (msg) setMsg(null);
                  }}
                  multiline
                  numberOfLines={3}
                  autoFocus={true}
                />

                {msg ? (
                  <View style={s.errorBanner}>
                    <Text style={s.errorText}>{msg}</Text>
                  </View>
                ) : null}
              </View>
            </MotionView>

            {/* Action Buttons */}
            <MotionView delay={90} duration={240} translateY={4}>
              <View style={s.actionsSection}>
                <PressableMotion
                  scaleOnPress={0.98}
                  style={[s.reverseBtn, busy && s.btnDisabled]}
                  onPress={confirm}
                  disabled={busy}
                >
                  {busy ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={s.reverseBtnText}>
                      {t('vendors.reverse', { defaultValue: 'Confirm Reversal' })}
                    </Text>
                  )}
                </PressableMotion>

                <PressableMotion
                  scaleOnPress={0.98}
                  style={s.cancelBtn}
                  onPress={() => router.back()}
                  disabled={busy}
                >
                  <Text style={s.cancelBtnText}>
                    {t('common.cancel', { defaultValue: 'Cancel' })}
                  </Text>
                </PressableMotion>
              </View>
            </MotionView>

            <View style={s.bottomSpacer} />
          </ScrollView>
        </KeyboardAvoidingView>

        <BrickConfirmModal
          visible={showConfirmModal}
          onClose={() => setShowConfirmModal(false)}
          onConfirm={reverse}
          loading={busy}
          variant="danger"
          title={t('vendors.reverse', { defaultValue: 'Confirm Reversal' })}
          subtitle={`Audit reversal for ${entryTypeLabel}`}
          message="This creates a controlled server reversal. The vendor's ledger balance will be adjusted and an immutable audit log will be created."
          highlightLabel="Transaction Target"
          highlightBadge={kind === 'settlement' ? 'SETTLEMENT' : 'VENDOR PAYMENT'}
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
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
    backgroundColor: '#F8FAFC',
    flex: 1,
  },
  keyboardView: {
    flex: 1,
    backgroundColor: '#F8FAFC',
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
  cautionCard: {
    backgroundColor: '#FEF2F2',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 16,
    marginBottom: 12,
  },
  cautionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  cautionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#991B1B',
  },
  cautionText: {
    fontSize: 12.5,
    color: '#7F1D1D',
    lineHeight: 18,
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
  },
  requiredAsterisk: {
    color: '#DC2626',
    fontWeight: '700',
  },
  textInput: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#0F172A',
  },
  multilineInput: {
    height: 90,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 10,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#991B1B',
  },
  actionsSection: {
    gap: 10,
  },
  reverseBtn: {
    backgroundColor: '#DC2626',
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 3,
  },
  btnDisabled: {
    opacity: 0.65,
  },
  reverseBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  cancelBtn: {
    backgroundColor: '#FFFFFF',
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '700',
  },
  bottomSpacer: {
    height: 32,
  },
});
