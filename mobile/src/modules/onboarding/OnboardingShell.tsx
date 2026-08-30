import React, { type PropsWithChildren } from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Building2,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { MotionView } from '@/design-system/motion';

type Props = PropsWithChildren<{
  currentStep: 2 | 3;
  totalSteps?: number;
  stepBadgeText?: string;
  title: string;
  subtitle: string;
  badgeText?: string;
}>;

export function OnboardingShell({
  currentStep,
  totalSteps = 4,
  stepBadgeText,
  title,
  subtitle,
  badgeText = 'Enterprise Edition',
  children,
}: Props) {
  const defaultStepBadge =
    currentStep === 2
      ? 'STEP 2 OF 4 • PLANT SETUP'
      : 'STEP 3 OF 4 • DEFAULT MASTERS';

  return (
    <Screen style={styles.screenSafeArea} contentStyle={styles.screenContent}>
      <View style={styles.pageContainer}>
        {/* Top Brand Bar */}
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <View style={styles.brandBadge}>
              <View style={styles.brandIconWrap}>
                <Building2 size={14} color="#07833F" />
              </View>
              <Text style={styles.brandText}>BrickOps</Text>
            </View>

            <View style={styles.editionPill}>
              <Sparkles size={10} color="#07833F" style={{ marginRight: 3 }} />
              <Text style={styles.editionPillText}>{badgeText}</Text>
            </View>
          </View>
        </View>

        {/* 4-Step Segmented Progress Bar */}
        <View style={styles.progressContainer}>
          <View style={styles.segmentRow}>
            {Array.from({ length: totalSteps }, (_, i) => {
              const stepIndex = i + 1;
              const isCompleted = stepIndex < currentStep;
              const isActive = stepIndex === currentStep;

              return (
                <View key={stepIndex} style={styles.segmentWrapper}>
                  <View
                    style={[
                      styles.segmentBar,
                      isCompleted && styles.segmentCompleted,
                      isActive && styles.segmentActive,
                    ]}
                  />
                </View>
              );
            })}
          </View>

          {/* Step Pill */}
          <View style={styles.stepPillRow}>
            <View style={styles.stepBadge}>
              <View style={styles.stepDot} />
              <Text style={styles.stepBadgeText}>
                {stepBadgeText ?? defaultStepBadge}
              </Text>
            </View>
            <Text style={styles.stepFractionText}>
              Step {currentStep} of {totalSteps}
            </Text>
          </View>
        </View>

        {/* Heading Section */}
        <MotionView delay={20} duration={220} translateY={4}>
          <View style={styles.heading}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
        </MotionView>

        {/* Main Content Area */}
        <MotionView delay={50} duration={240} translateY={6}>
          <View style={styles.childrenContainer}>{children}</View>
        </MotionView>

        {/* Trust Footer */}
        <MotionView delay={90} duration={240} translateY={6}>
          <View style={styles.trustFooter}>
            <View style={styles.trustItem}>
              <ShieldCheck size={12} color="#07833F" style={{ marginRight: 4 }} />
              <Text style={styles.trustText}>Multi-Plant Enterprise</Text>
            </View>
            <Text style={styles.trustDot}>•</Text>
            <View style={styles.trustItem}>
              <Lock size={11} color="#64748B" style={{ marginRight: 4 }} />
              <Text style={styles.trustText}>256-Bit SSL Encrypted</Text>
            </View>
          </View>
        </MotionView>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#F8FAFC',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8FAFC',
    flexGrow: 1,
    paddingBottom: 40,
  },
  pageContainer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 16,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    gap: 5,
  },
  brandIconWrap: {
    width: 18,
    height: 18,
    borderRadius: 5,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    color: '#07833F',
    fontWeight: '900',
    fontSize: 13.5,
    letterSpacing: -0.2,
  },
  editionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  editionPillText: {
    color: '#475569',
    fontSize: 10.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  progressContainer: {
    gap: 8,
    marginTop: 2,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  segmentWrapper: {
    flex: 1,
    height: 5,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    overflow: 'hidden',
  },
  segmentBar: {
    flex: 1,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
  },
  segmentCompleted: {
    backgroundColor: '#059669',
  },
  segmentActive: {
    backgroundColor: '#10B981',
  },
  stepPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#D1FAE5',
    gap: 5,
  },
  stepDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#059669',
  },
  stepBadgeText: {
    color: '#047857',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  stepFractionText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  heading: {
    gap: 4,
  },
  title: {
    color: '#07152F',
    fontSize: 25,
    lineHeight: 32,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: '#64748B',
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: '500',
  },
  childrenContainer: {
    gap: 16,
  },
  trustFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 8,
    flexWrap: 'wrap',
    marginTop: 8,
  },
  trustItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  trustText: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '600',
  },
  trustDot: {
    color: '#CBD5E1',
    fontSize: 12,
  },
});
