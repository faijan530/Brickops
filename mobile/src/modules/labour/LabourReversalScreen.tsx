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
  IconRotateCcw,
  IconShieldAlert,
  PeopleHeaderIllustration,
} from '@/design-system/components/BrickIcons';
import { labourApi } from './api';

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

  const reverse = async () => {
    if (!targetId || !reason.trim()) {
      setMsg(
        t('labour.reasonRequired', {
          defaultValue: 'Please enter a valid reversal reason.',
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
        qc.invalidateQueries({ queryKey: ['reports'] }),
      ]);

      router.back();
    } catch {
      setMsg(
        t('labour.reverseFailed', {
          defaultValue: 'Labour transaction could not be reversed.',
        })
      );
    } finally {
      setBusy(false);
    }
  };

  const confirm = () => {
    if (!reason.trim()) {
      setMsg(
        t('labour.reasonRequired', {
          defaultValue: 'Please enter a valid reversal reason.',
        })
      );
      return;
    }

    Alert.alert(
      t('labour.reverse', { defaultValue: 'Confirm Reversal' }),
      t('labour.reverseConfirm', {
        defaultValue:
          'This creates a server-controlled counter-entry. Continue only if the original Labour transaction is wrong.',
      }),
      [
        { text: t('common.cancel', { defaultValue: 'Cancel' }), style: 'cancel' },
        {
          text: t('labour.reverse', { defaultValue: 'Reverse Entry' }),
          style: 'destructive',
          onPress: () => void reverse(),
        },
      ]
    );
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
                  <IconShieldAlert size={20} color="#DC2626" />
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
                    <IconShieldAlert size={16} color="#DC2626" />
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
                    <IconRotateCcw size={18} color="#FFFFFF" />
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
    fontSize: 14,
    fontWeight: '800',
    color: '#9F1239',
  },
  noticeText: {
    fontSize: 12.5,
    color: '#881337',
    lineHeight: 18,
  },
  targetBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#FFE4E6',
  },
  targetBadgeLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9F1239',
  },
  targetBadgeValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#BE123C',
  },

  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#475569',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  reasonInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: '#0F172A',
    minHeight: 110,
    textAlignVertical: 'top',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#DC2626',
  },

  dangerButton: {
    backgroundColor: '#DC2626',
    borderRadius: 14,
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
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
