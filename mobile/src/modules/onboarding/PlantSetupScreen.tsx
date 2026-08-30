import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  Globe2,
  Info,
  MapPin,
  Navigation,
  Phone,
  Sparkles,
} from 'lucide-react-native';
import { MotionView, PressableMotion } from '@/design-system/motion';
import { OnboardingShell } from './OnboardingShell';
import { onboardingApi } from './api';

const POPULAR_STATES = [
  'Maharashtra',
  'Uttar Pradesh',
  'Bihar',
  'Gujarat',
  'Madhya Pradesh',
  'Rajasthan',
  'West Bengal',
  'Punjab',
  'Haryana',
  'Odisha',
];

export function PlantSetupScreen() {
  const { t } = useTranslation();
  const [plantName, setPlantName] = useState('');
  const [address, setAddress] = useState('');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [mobile, setMobile] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (
      plantName.trim().length < 2 ||
      address.trim().length < 5 ||
      state.trim().length < 2 ||
      district.trim().length < 2
    ) {
      setError(
        t('onboarding.completeRequired', {
          defaultValue: 'Please fill in all required plant details.',
        })
      );
      return;
    }
    if (mobile && !/^[6-9]\d{9}$/.test(mobile.trim())) {
      setError(
        t('onboarding.mobileInvalid', {
          defaultValue: 'Enter a valid 10-digit Indian mobile number.',
        })
      );
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await onboardingApi.createPlant({
        plantName: plantName.trim(),
        address: address.trim(),
        state: state.trim(),
        district: district.trim(),
        ...(mobile.trim() ? { mobile: mobile.trim() } : {}),
      });
      router.replace('/onboarding/masters');
    } catch {
      setError(
        t('onboarding.plantFailed', {
          defaultValue: 'Could not save the plant. Please try again.',
        })
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <OnboardingShell
      currentStep={2}
      stepBadgeText={t('onboarding.stepPlant', { defaultValue: 'Step 2 of 4 • Plant Setup' }).toUpperCase()}
      title={t('onboarding.plantTitle', { defaultValue: 'Set up your first plant' })}
      subtitle={t('onboarding.plantSubtitle', {
        defaultValue: 'Add the primary manufacturing kiln or facility details for daily production & inventory.',
      })}
    >
      <View style={styles.formContainer}>
        {/* Section 1: Plant Identity & Location */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconCircle, { backgroundColor: '#ECFDF5' }]}>
              <Building2 size={16} color="#059669" />
            </View>
            <View style={styles.sectionTitleWrap}>
              <Text style={styles.sectionTitle}>Plant Identification</Text>
              <Text style={styles.sectionSub}>Main manufacturing unit & location</Text>
            </View>
          </View>

          {/* Plant Name */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {t('onboarding.plantName', { defaultValue: 'Plant name' })}{' '}
              <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={styles.inputContainer}>
              <Building2 size={16} color="#64748B" style={styles.inputLeadingIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Ganga Fly Ash Kiln - Unit 1"
                placeholderTextColor="#94A3B8"
                value={plantName}
                onChangeText={(v) => {
                  setPlantName(v);
                  if (error) setError(null);
                }}
                autoCapitalize="words"
                editable={!busy}
              />
            </View>
          </View>

          {/* Plant Address */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {t('onboarding.address', { defaultValue: 'Plant address' })}{' '}
              <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={[styles.inputContainer, styles.textAreaContainer]}>
              <MapPin size={16} color="#64748B" style={[styles.inputLeadingIcon, { marginTop: 12 }]} />
              <TextInput
                style={[styles.textInput, styles.textAreaInput]}
                placeholder="Plot / Survey No., Industrial Area, Village or Highway"
                placeholderTextColor="#94A3B8"
                value={address}
                onChangeText={(v) => {
                  setAddress(v);
                  if (error) setError(null);
                }}
                multiline
                numberOfLines={2}
                textAlignVertical="top"
                editable={!busy}
              />
            </View>
          </View>

          {/* State */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {t('onboarding.state', { defaultValue: 'State' })}{' '}
              <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={styles.inputContainer}>
              <Globe2 size={16} color="#64748B" style={styles.inputLeadingIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Maharashtra"
                placeholderTextColor="#94A3B8"
                value={state}
                onChangeText={(v) => {
                  setState(v);
                  if (error) setError(null);
                }}
                autoCapitalize="words"
                editable={!busy}
              />
            </View>

            {/* Quick State Suggestions */}
            <View style={styles.chipsRow}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsScroll}
              >
                {POPULAR_STATES.map((st) => {
                  const isSelected = state.trim().toLowerCase() === st.toLowerCase();
                  return (
                    <PressableMotion
                      key={st}
                      scaleOnPress={0.93}
                      onPress={() => {
                        setState(st);
                        if (error) setError(null);
                      }}
                      style={[styles.stateChip, isSelected && styles.stateChipActive]}
                    >
                      {isSelected && (
                        <Check size={11} color="#047857" style={{ marginRight: 3 }} />
                      )}
                      <Text
                        style={[
                          styles.stateChipText,
                          isSelected && styles.stateChipTextActive,
                        ]}
                      >
                        {st}
                      </Text>
                    </PressableMotion>
                  );
                })}
              </ScrollView>
            </View>
          </View>

          {/* District */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {t('onboarding.district', { defaultValue: 'District' })}{' '}
              <Text style={styles.requiredStar}>*</Text>
            </Text>
            <View style={styles.inputContainer}>
              <Navigation size={16} color="#64748B" style={styles.inputLeadingIcon} />
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Pune, Varanasi, Patna"
                placeholderTextColor="#94A3B8"
                value={district}
                onChangeText={(v) => {
                  setDistrict(v);
                  if (error) setError(null);
                }}
                autoCapitalize="words"
                editable={!busy}
              />
            </View>
          </View>
        </View>

        {/* Section 2: Plant Contact & Dispatch (Optional) */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={[styles.sectionIconCircle, { backgroundColor: '#EEF2FF' }]}>
              <Phone size={16} color="#4F46E5" />
            </View>
            <View style={styles.sectionTitleWrap}>
              <Text style={styles.sectionTitle}>Plant Contact (Optional)</Text>
              <Text style={styles.sectionSub}>For gate passes, weighbridge & delivery coordination</Text>
            </View>
          </View>

          {/* Plant Mobile */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {t('onboarding.plantMobileOptional', {
                defaultValue: 'Plant phone / mobile (optional)',
              })}
            </Text>
            <View style={styles.inputContainer}>
              <View style={styles.countryCodeBadge}>
                <Phone size={14} color="#64748B" style={{ marginRight: 4 }} />
                <Text style={styles.countryCodeText}>+91</Text>
              </View>
              <TextInput
                style={styles.textInput}
                placeholder="10-digit contact number"
                placeholderTextColor="#94A3B8"
                value={mobile}
                onChangeText={(v) => {
                  setMobile(v.replace(/[^0-9]/g, ''));
                  if (error) setError(null);
                }}
                keyboardType="phone-pad"
                maxLength={10}
                editable={!busy}
              />
            </View>
          </View>
        </View>

        {/* Pro-Tip Callout Banner */}
        <View style={styles.tipBanner}>
          <View style={styles.tipIconWrap}>
            <Sparkles size={16} color="#059669" />
          </View>
          <View style={styles.tipContent}>
            <Text style={styles.tipTitle}>Multi-Kiln & Multi-Location Ready</Text>
            <Text style={styles.tipText}>
              You can add secondary kilns, weighbridge locations, and stocking yards anytime after completing setup.
            </Text>
          </View>
        </View>

        {/* Error Display */}
        {error && (
          <MotionView delay={0} duration={180} translateY={-2}>
            <View style={styles.errorBox}>
              <AlertCircle size={16} color="#B42318" style={{ marginTop: 1 }} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          </MotionView>
        )}

        {/* Action Button */}
        <PressableMotion
          scaleOnPress={0.97}
          onPress={() => void submit()}
          disabled={busy}
          style={[styles.primaryButton, busy && styles.primaryButtonDisabled]}
          accessibilityRole="button"
          accessibilityLabel="Save plant and continue"
        >
          {busy ? (
            <View style={styles.btnContentRow}>
              <ActivityIndicator color="#FFFFFF" size="small" />
              <Text style={styles.primaryButtonText}>Saving Plant Details…</Text>
            </View>
          ) : (
            <View style={styles.btnContentRow}>
              <Text style={styles.primaryButtonText}>
                {t('onboarding.savePlant', { defaultValue: 'Save plant & continue' })}
              </Text>
              <ArrowRight size={18} color="#FFFFFF" style={{ marginLeft: 6 }} />
            </View>
          )}
        </PressableMotion>
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  formContainer: {
    gap: 16,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1.5,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  sectionIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitleWrap: {
    flex: 1,
  },
  sectionTitle: {
    color: '#07152F',
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  sectionSub: {
    color: '#64748B',
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 1,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    color: '#334155',
    fontSize: 12.5,
    fontWeight: '700',
  },
  requiredStar: {
    color: '#EF4444',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  textAreaContainer: {
    alignItems: 'flex-start',
    minHeight: 74,
    paddingVertical: 4,
  },
  inputLeadingIcon: {
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    color: '#07152F',
    fontSize: 14,
    fontWeight: '500',
    paddingVertical: 10,
  },
  textAreaInput: {
    paddingTop: 10,
    minHeight: 60,
  },
  countryCodeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  countryCodeText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '700',
  },
  chipsRow: {
    marginTop: 4,
  },
  chipsScroll: {
    gap: 6,
    paddingVertical: 2,
  },
  stateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  stateChipActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  stateChipText: {
    color: '#475569',
    fontSize: 11.5,
    fontWeight: '600',
  },
  stateChipTextActive: {
    color: '#047857',
    fontWeight: '700',
  },
  tipBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#DCFCE7',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  tipIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  tipContent: {
    flex: 1,
    gap: 2,
  },
  tipTitle: {
    color: '#166534',
    fontSize: 12.5,
    fontWeight: '800',
  },
  tipText: {
    color: '#15803D',
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '500',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FDECEC',
    borderWidth: 1,
    borderColor: '#FECDCA',
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  errorText: {
    flex: 1,
    color: '#B42318',
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 18,
  },
  primaryButton: {
    backgroundColor: '#07833F',
    borderRadius: 12,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    shadowColor: '#07833F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
    marginTop: 4,
  },
  primaryButtonDisabled: {
    opacity: 0.7,
  },
  btnContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
});
