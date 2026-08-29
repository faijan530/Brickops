import React, { type PropsWithChildren } from 'react';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import {
  ArrowLeft,
  Building2,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react-native';
import { Screen } from '@/design-system/components/Screen';
import { MotionView, PressableMotion } from '@/design-system/motion';

type Props = PropsWithChildren<{
  title: string;
  subtitle: string;
  showBack?: boolean;
  onBack?: () => void;
  badgeText?: string;
}>;

export function AuthShell({
  title,
  subtitle,
  showBack = false,
  onBack,
  badgeText = 'Enterprise Edition',
  children,
}: Props) {
  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      router.back();
    }
  };

  return (
    <Screen style={styles.screenSafeArea} contentStyle={styles.screenContent}>
      <View style={styles.pageContainer}>
        {/* Top Header Bar */}
        <View style={styles.topBar}>
          {showBack ? (
            <PressableMotion
              scaleOnPress={0.9}
              onPress={handleBack}
              style={styles.backBtn}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <ArrowLeft size={18} color="#07152F" />
            </PressableMotion>
          ) : (
            <View style={styles.backPlaceholder} />
          )}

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

        {/* Heading Section */}
        <MotionView delay={20} duration={220} translateY={4}>
          <View style={styles.heading}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
        </MotionView>

        {/* Main Content Area (Full Width) */}
        <MotionView delay={50} duration={240} translateY={6}>
          <View style={styles.childrenContainer}>{children}</View>
        </MotionView>

        {/* Security & Multi-Plant Trust Footer */}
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
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  backPlaceholder: {
    width: 36,
    height: 36,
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
  heading: {
    gap: 4,
    marginTop: 2,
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
    lineHeight: 19,
    fontWeight: '500',
  },
  childrenContainer: {
    gap: 14,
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
    marginTop: 6,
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
