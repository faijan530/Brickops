import React, { createContext, useContext, useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from '../motion/BrickMotion';

// Synchronized shimmer context so all skeleton components animate in perfect unison
const ShimmerContext = createContext<Animated.AnimatedInterpolation<string | number> | null>(null);

export function ShimmerProvider({ children }: { children: React.ReactNode }) {
  const reduceMotion = useReducedMotion();
  const [shimmerAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduceMotion) return;

    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 750,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: false,
        }),
      ])
    );
    animation.start();

    return () => animation.stop();
  }, [shimmerAnim, reduceMotion]);

  const animatedBg = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['#E2E8F0', '#EDF2F7'],
  });

  return (
    <ShimmerContext.Provider value={animatedBg}>
      {children}
    </ShimmerContext.Provider>
  );
}

interface SkeletonBoxProps {
  width?: number | `${number}%` | 'auto';
  height?: number | `${number}%`;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonBox({
  width = '100%',
  height = 16,
  borderRadius = 8,
  style,
}: SkeletonBoxProps) {
  const animatedBg = useContext(ShimmerContext);
  const reduceMotion = useReducedMotion();

  if (reduceMotion || !animatedBg) {
    return (
      <View
        style={[
          styles.staticBox,
          { width, height, borderRadius },
          style,
        ]}
      />
    );
  }

  return (
    <Animated.View
      style={[
        styles.staticBox,
        {
          width,
          height,
          borderRadius,
          backgroundColor: animatedBg,
        },
        style,
      ]}
    />
  );
}

export function SkeletonLine({
  width = '100%',
  height = 12,
  borderRadius = 6,
  style,
}: SkeletonBoxProps) {
  return <SkeletonBox width={width} height={height} borderRadius={borderRadius} style={style} />;
}

export function SkeletonCircle({
  size = 36,
  style,
}: {
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return <SkeletonBox width={size} height={size} borderRadius={size / 2} style={style} />;
}

// -------------------------------------------------------------
// COMPOSED SKELETON COMPONENTS MATCHING APPROVED HOME UI
// -------------------------------------------------------------

export function HeaderSkeleton() {
  return (
    <View style={styles.headerContainer}>
      <View style={styles.headerTitles}>
        <SkeletonLine width={85} height={13} borderRadius={6} style={styles.headerMutedLine} />
        <SkeletonLine width={180} height={26} borderRadius={8} style={styles.headerTitleLine} />
        <SkeletonBox width={90} height={22} borderRadius={11} style={styles.headerBadge} />
      </View>
      <SkeletonCircle size={44} style={styles.headerGlobe} />
    </View>
  );
}

export function FilterSkeleton() {
  return (
    <View style={styles.filterContainer}>
      <SkeletonBox width="24%" height={38} borderRadius={12} style={styles.filterPillActive} />
      <SkeletonBox width="24%" height={38} borderRadius={12} style={styles.filterPill} />
      <SkeletonBox width="24%" height={38} borderRadius={12} style={styles.filterPill} />
      <SkeletonBox width="24%" height={38} borderRadius={12} style={styles.filterPill} />
    </View>
  );
}

export function KpiCardSkeleton() {
  return (
    <View style={styles.kpiCard}>
      <View style={styles.kpiTopRow}>
        <SkeletonBox width={38} height={38} borderRadius={10} />
        <View style={styles.kpiLabelValue}>
          <SkeletonLine width={55} height={11} borderRadius={4} />
          <SkeletonLine width={75} height={17} borderRadius={5} style={{ marginTop: 4 }} />
        </View>
      </View>
      <View style={styles.kpiBottomRow}>
        <SkeletonLine width={55} height={10} borderRadius={4} />
        <SkeletonLine width={35} height={10} borderRadius={4} />
      </View>
    </View>
  );
}

export function KpiGridSkeleton() {
  return (
    <View style={styles.kpiGrid}>
      <KpiCardSkeleton />
      <KpiCardSkeleton />
      <KpiCardSkeleton />
      <KpiCardSkeleton />
      <KpiCardSkeleton />
      <KpiCardSkeleton />
    </View>
  );
}

export function ActionCardSkeleton() {
  return (
    <View style={styles.actionCard}>
      <View style={styles.actionHeaderRow}>
        <SkeletonBox width={32} height={32} borderRadius={8} />
        <SkeletonCircle size={22} />
      </View>
      <View style={styles.actionMiddle}>
        <SkeletonLine width={75} height={13} borderRadius={5} />
        <SkeletonLine width="90%" height={9} borderRadius={4} style={{ marginTop: 5 }} />
      </View>
      <View style={styles.actionDivider} />
      <View style={styles.actionFooterRow}>
        <SkeletonBox width={24} height={24} borderRadius={7} />
        <View style={{ flex: 1, gap: 3 }}>
          <SkeletonLine width={70} height={10} borderRadius={4} />
          <SkeletonLine width={85} height={8} borderRadius={4} />
        </View>
      </View>
    </View>
  );
}

export function ActionRowSkeleton() {
  return (
    <View style={styles.actionRow}>
      <ActionCardSkeleton />
      <ActionCardSkeleton />
    </View>
  );
}

export function QuickActionCardSkeleton() {
  return (
    <View style={styles.quickCard}>
      <SkeletonBox width={36} height={36} borderRadius={10} />
      <SkeletonLine width={65} height={12} borderRadius={5} style={{ flex: 1 }} />
      <SkeletonCircle size={22} />
    </View>
  );
}

export function QuickActionsSkeleton() {
  return (
    <View style={styles.quickSection}>
      <SkeletonLine width={110} height={16} borderRadius={6} style={{ marginBottom: 4 }} />
      <View style={styles.quickGrid}>
        <QuickActionCardSkeleton />
        <QuickActionCardSkeleton />
        <QuickActionCardSkeleton />
        <QuickActionCardSkeleton />
        <QuickActionCardSkeleton />
        <QuickActionCardSkeleton />
      </View>
    </View>
  );
}

export function BannerSkeleton() {
  return (
    <View style={styles.bannerCard}>
      <SkeletonBox width="100%" height="100%" borderRadius={20} />
    </View>
  );
}

/**
 * Full-screen skeleton matching the entire Home page structure
 * to eliminate layout shifts when loading.
 */
export function HomeSkeleton() {
  return (
    <ShimmerProvider>
      <View style={styles.skeletonScreen}>
        <HeaderSkeleton />
        <View style={styles.bodyContainer}>
          <FilterSkeleton />
          <KpiGridSkeleton />
          <ActionRowSkeleton />
          <QuickActionsSkeleton />
          <BannerSkeleton />
        </View>
      </View>
    </ShimmerProvider>
  );
}

/**
 * Full-screen skeleton matching the Action Centre layout
 */
export function ActionCentreSkeleton() {
  return (
    <ShimmerProvider>
      <View style={styles.actionCentreSkeletonScreen}>
        {/* Header Skeleton */}
        <View style={styles.acHeaderRow}>
          <View style={styles.acHeaderLeft}>
            <SkeletonLine width={180} height={28} borderRadius={8} />
            <SkeletonLine width={220} height={14} borderRadius={5} style={{ marginTop: 8 }} />
            <SkeletonLine width={160} height={14} borderRadius={5} style={{ marginTop: 4 }} />
          </View>
          <SkeletonBox width={90} height={90} borderRadius={18} />
        </View>

        {/* 4-Segment Filter Bar Skeleton */}
        <View style={styles.acFilterBar}>
          <SkeletonBox width="23%" height={38} borderRadius={10} style={styles.filterPillActive} />
          <SkeletonBox width="23%" height={38} borderRadius={10} style={styles.filterPill} />
          <SkeletonBox width="23%" height={38} borderRadius={10} style={styles.filterPill} />
          <SkeletonBox width="23%" height={38} borderRadius={10} style={styles.filterPill} />
        </View>

        {/* Heading + Count Badge Skeleton */}
        <View style={styles.acSectionHeader}>
          <SkeletonLine width={140} height={20} borderRadius={6} />
          <SkeletonBox width={60} height={24} borderRadius={12} />
        </View>

        {/* Action Card Skeleton */}
        <View style={styles.acPendingCard}>
          <View style={styles.acCardTopRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <SkeletonBox width={48} height={48} borderRadius={14} />
              <View style={{ gap: 6 }}>
                <SkeletonLine width={90} height={16} borderRadius={5} />
                <SkeletonLine width={110} height={13} borderRadius={4} />
              </View>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 6 }}>
              <SkeletonLine width={100} height={18} borderRadius={5} />
              <SkeletonLine width={65} height={12} borderRadius={4} />
            </View>
          </View>

          <View style={styles.acDivider} />

          <View style={styles.acCardBottomRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <SkeletonBox width={40} height={40} borderRadius={12} />
              <View style={{ gap: 4 }}>
                <SkeletonLine width={45} height={11} borderRadius={4} />
                <SkeletonLine width={80} height={13} borderRadius={4} />
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <SkeletonBox width={75} height={26} borderRadius={13} />
              <SkeletonCircle size={18} />
            </View>
          </View>
        </View>

        {/* Informational Banner Skeleton */}
        <View style={styles.acBanner}>
          <SkeletonBox width={48} height={48} borderRadius={14} />
          <View style={{ flex: 1, gap: 6 }}>
            <SkeletonLine width={180} height={15} borderRadius={5} />
            <SkeletonLine width="90%" height={12} borderRadius={4} />
          </View>
          <SkeletonCircle size={18} />
        </View>
      </View>
    </ShimmerProvider>
  );
}

export function AccountsSkeleton() {
  return (
    <ShimmerProvider>
      <View style={styles.accountsSkeletonContainer}>
        {/* Header Skeleton */}
        <View style={styles.accountsHeaderRow}>
          <View style={{ flex: 1, gap: 8, paddingRight: 16 }}>
            <SkeletonLine width={140} height={28} borderRadius={8} />
            <SkeletonLine width="90%" height={14} borderRadius={5} />
            <SkeletonLine width="75%" height={14} borderRadius={5} />
          </View>
          <SkeletonBox width={100} height={100} borderRadius={20} />
        </View>

        {/* 5 Action Cards Skeleton */}
        <View style={{ gap: 11, marginTop: 8 }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={styles.accountCardSkeleton}>
              <SkeletonBox width={46} height={46} borderRadius={14} />
              <SkeletonLine width={150} height={18} borderRadius={6} style={{ flex: 1, marginLeft: 14 }} />
              <SkeletonCircle size={18} />
            </View>
          ))}
        </View>

        {/* Brand Area Skeleton */}
        <View style={styles.accountsBrandSkeleton}>
          <View style={{ gap: 8, width: 140 }}>
            <SkeletonLine width={110} height={22} borderRadius={6} />
            <SkeletonLine width={130} height={13} borderRadius={4} />
            <SkeletonLine width={120} height={13} borderRadius={4} />
          </View>
          <SkeletonBox width={120} height={100} borderRadius={12} />
        </View>
      </View>
    </ShimmerProvider>
  );
}

const styles = StyleSheet.create({
  accountsSkeletonContainer: {
    padding: 20,
    gap: 16,
  },
  accountsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  accountCardSkeleton: {
    height: 78,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  accountsBrandSkeleton: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 20,
    height: 120,
  },
  staticBox: {
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  skeletonScreen: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  headerContainer: {
    backgroundColor: '#C8EAD9',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 22,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitles: {
    gap: 5,
  },
  headerMutedLine: {
    backgroundColor: '#B5DEC9',
  },
  headerTitleLine: {
    backgroundColor: '#A3D4BA',
  },
  headerBadge: {
    backgroundColor: '#B5DEC9',
    marginTop: 2,
  },
  headerGlobe: {
    backgroundColor: '#B5DEC9',
  },
  bodyContainer: {
    padding: 16,
    gap: 16,
  },
  filterContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 4,
    height: 48,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterPillActive: {
    backgroundColor: '#E2E8F0',
  },
  filterPill: {
    backgroundColor: '#F1F5F9',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  kpiCard: {
    width: '48.6%',
    minHeight: 114,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 11,
    justifyContent: 'space-between',
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  kpiLabelValue: {
    flex: 1,
    justifyContent: 'center',
  },
  kpiBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 2,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  actionCard: {
    flex: 1,
    minHeight: 144,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 12,
    justifyContent: 'space-between',
  },
  actionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  actionMiddle: {
    marginVertical: 4,
  },
  actionDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 4,
  },
  actionFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quickSection: {
    gap: 10,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  quickCard: {
    width: '48.6%',
    minHeight: 66,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bannerCard: {
    height: 160,
    borderRadius: 20,
    overflow: 'hidden',
  },
  actionCentreSkeletonScreen: {
    flex: 1,
    padding: 16,
    gap: 20,
  },
  acHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  acHeaderLeft: {
    flex: 1,
    paddingRight: 12,
  },
  acFilterBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 6,
    height: 52,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },
  acSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  acPendingCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECEEF2',
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  acCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  acDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
  },
  acCardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  acBanner: {
    backgroundColor: '#FFF5F0',
    borderWidth: 1,
    borderColor: '#FFE4D6',
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});

export const BrickSkeleton = SkeletonBox;
