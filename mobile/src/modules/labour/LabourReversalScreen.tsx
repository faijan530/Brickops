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
import {
  AlertTriangle,
  Check,
  PeopleHeaderIllustration,
  Plus,
  RotateCcw,
  ShieldAlert,
} from '@/design-system/components/BrickIcons';
import { Screen } from '@/design-system/components/Screen';
import { BrickConfirmModal } from '@/design-system/components/BrickConfirmModal';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { labourApi } from './api';

const QUICK_REASONS = [
  'Duplicate entry',
  'Wrong rate entered',
  'Incorrect worker selected',
  'Cancelled shift',
  'Data entry correction',
];

export function LabourReversalScreen() {
  const { t } = useTranslation();
  const { kind, targetId } = useLocalSearchParams<{
    kind: 'work' | 'payment';
    targetId: string;
  }>();
  const qc = useQueryClient();

  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const reverse = async () => {
    if (!targetId || reason.trim().length < 2) {
      setMsg(
        t('labour.reasonRequired', {
          defaultValue: 'Please enter a reversal reason (minimum 2 characters).',
        })
      );
      return;
    }

    setBusy(true);
    setMsg(null);

    try {
      if (kind === 'payment') {
        await labourApi.reversePayment(targetId, reason.trim());
      } else {
        await labourApi.reverseWork(targetId, reason.trim());
      }

      await Promise.allSettled([
        qc.invalidateQueries({ queryKey: ['labour'] }),
        qc.invalidateQueries({ queryKey: ['production', 'labour'] }),
      ]);

      setShowConfirmModal(false);
      router.back();
    } catch {
      setShowConfirmModal(false);
      setMsg(
        t('labour.reversalFailed', {
          defaultValue: 'Reversal could not be completed. Please try again.',
        })
      );
    } finally {
      setBusy(false);
    }
  };

  const confirm = () => {
    if (!targetId || reason.trim().length < 2) {
      setMsg(
        t('labour.reasonRequired', {
          defaultValue: 'Please enter a reversal reason (minimum 2 characters).',
        })
      );
      return;
    }

    setShowConfirmModal(true);
  };

  return (
    <View style={styles.outerContainer}>
      <Screen scroll={false} style={styles.screenSafeArea} contentStyle={styles.screenContent}>
        {/* 1. Header */}
        <BrickScreenHeader
          title={
            kind === 'payment'
              ? t('labour.reversePayment', { defaultValue: 'Reverse Payment' })
              : t('labour.reverseWork', { defaultValue: 'Reverse Work Entry' })
          }
          subtitle="Audit-compliant ledger counter-entry"
          illustration={<PeopleHeaderIllustration width={105} height={85} />}
          showBack={true}
          onBack={() => router.back()}
          delay={0}
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}
        >
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* 2. Audit Notice Card */}
            <MotionView delay={20} duration={240} translateY={4}>
              <View style={styles.noticeCard}>
                <View style={styles.noticeHeaderRow}>
                  <ShieldAlert size={18} color="#DC2626" strokeWidth={2.2} />
                  <Text style={styles.noticeTitle}>Authoritative Counter-Entry</Text>
                </View>
                <Text style={styles.noticeText}>
                  {t('labour.reverseHelp', {
                    defaultValue:
                      'Labour is separate from Expense. Reversal keeps the original Labour entry and creates the authoritative counter-entry in the ledger.',
                  })}
                </Text>

                <View style={styles.targetBadge}>
                  <Text style={styles.targetBadgeLabel}>Target Type: </Text>
                  <Text style={styles.targetBadgeValue}>
                    {kind === 'payment' ? 'PAYMENT' : 'WORK ENTRY'}
                  </Text>
                </View>
              </View>
            </MotionView>

            {/* 3. Reason Input Section */}
            <MotionView delay={40} duration={240} translateY={4}>
              <View style={styles.sectionCard}>
                <Text style={styles.sectionLabel}>
                  {t('labour.reason', { defaultValue: 'Reason for Reversal' }).toUpperCase()} *
                </Text>

                {/* Quick Reason Chips */}
                <View style={styles.quickReasonsRow}>
                  {QUICK_REASONS.map((r) => {
                    const isSelected = reason === r;
                    return (
                      <PressableMotion
                        key={r}
                        scaleOnPress={0.92}
                        style={[styles.quickChip, isSelected && styles.quickChipSelected]}
                        onPress={() => {
                          setReason(r);
                          if (msg) setMsg(null);
                        }}
                      >
                        {isSelected ? (
                          <Check size={11} color="#DC2626" strokeWidth={2.5} />
                        ) : (
                          <Plus size={11} color="#64748B" strokeWidth={2.2} />
                        )}
                        <Text style={[styles.quickChipText, isSelected && styles.quickChipTextSelected]}>
                          {r}
                        </Text>
                      </PressableMotion>
                    );
                  })}
                </View>

                <TextInput
                  style={styles.reasonInput}
                  placeholder="Explain why this entry is being reversed (e.g. Duplicate entry, Wrong amount, Entered for wrong worker)..."
                  placeholderTextColor="#94A3B8"
                  value={reason}
                  onChangeText={(text) => {
                    setReason(text);
                    if (msg) setMsg(null);
                  }}
                  multiline
                  numberOfLines={4}
                />

                {msg ? (
                  <View style={styles.errorBanner}>
                    <AlertTriangle size={15} color="#DC2626" strokeWidth={2.2} />
                    <Text style={styles.errorText}>{msg}</Text>
                  </View>
                ) : null}
              </View>
            </MotionView>

            {/* 4. Action Button */}
            <MotionView delay={60} duration={240} translateY={4}>
              <PressableMotion
                scaleOnPress={0.96}
                onPress={confirm}
                disabled={busy}
                style={[styles.dangerButton, busy && styles.buttonDisabled]}
              >
                {busy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <RotateCcw size={16} color="#FFFFFF" strokeWidth={2.2} />
                    <Text style={styles.dangerButtonText}>
                      {t('labour.reverse', { defaultValue: 'Confirm & Reverse' })}
                    </Text>
                  </>
                )}
              </PressableMotion>
            </MotionView>

            <View style={styles.bottomSpacer} />
          </ScrollView>
        </KeyboardAvoidingView>

        <BrickConfirmModal
          visible={showConfirmModal}
          onClose={() => setShowConfirmModal(false)}
          onConfirm={reverse}
          loading={busy}
          variant="danger"
          title={t('labour.reverse', { defaultValue: 'Confirm & Reverse' })}
          subtitle={kind === 'payment' ? 'Labour Payment Reversal' : 'Labour Work Entry Reversal'}
          message="This creates an immutable counter-entry in the labour ledger to nullify this transaction."
          highlightLabel="Transaction Target"
          highlightBadge={kind === 'payment' ? 'PAYMENT' : 'WORK ENTRY'}
          highlightRows={[
            { label: 'Target Reference', value: targetId || '-' },
            { label: 'Audit Reason', value: reason.trim() },
          ]}
          noticeText="Reversals cannot be undone once committed to the ledger."
          noticeType="warning"
          confirmText="Yes, Confirm & Reverse"
          cancelText="Cancel"
        />
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  screenSafeArea: {
    flex: 1,
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    flex: 1,
    paddingHorizontal: 0,
    paddingTop: 0,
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
    paddingTop: 14,
    paddingBottom: 32,
    gap: 14,
  },

  noticeCard: {
    backgroundColor: '#FFF1F2',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FECDD3',
    padding: 16,
    gap: 8,
  },
  noticeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  noticeTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#991B1B',
  },
  noticeText: {
    fontSize: 12,
    lineHeight: 18,
    color: '#B91C1C',
  },
  targetBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FECDD3',
    marginTop: 4,
  },
  targetBadgeLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#991B1B',
  },
  targetBadgeValue: {
    fontSize: 11,
    fontWeight: '800',
    color: '#DC2626',
  },

  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  quickReasonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  quickChipSelected: {
    backgroundColor: '#FFF1F2',
    borderColor: '#FECDD3',
  },
  quickChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  quickChipTextSelected: {
    color: '#DC2626',
    fontWeight: '700',
  },
  reasonInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    fontSize: 13.5,
    color: '#0F172A',
    minHeight: 90,
    textAlignVertical: 'top',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFF1F2',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FECDD3',
  },
  errorText: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
    flex: 1,
  },

  dangerButton: {
    backgroundColor: '#DC2626',
    borderRadius: 14,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  dangerButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  bottomSpacer: {
    height: 20,
  },
});
