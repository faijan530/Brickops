import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Screen } from '@/design-system/components/Screen';
import { MotionView, PressableMotion } from '@/design-system/motion/BrickMotion';
import { BrickScreenHeader } from '@/design-system/components/BrickScreenHeader';
import { IconChevronRight } from '@/design-system/components/BrickIcons';

export interface ToolItemConfig {
  id: string;
  title: string;
  description: string;
  onPress: () => void;
  icon: (props: { size: number; color: string }) => React.ReactElement;
  accentColor?: string;
  tileBg?: string;
  tileBorder?: string;
  badgeText?: string;
}

export interface SummaryCardStat {
  value: string;
  label: string;
  color?: string;
  subLabel?: string;
}

export interface SummaryCardItem {
  id?: string | undefined;
  icon?: ((props: { size: number; color: string }) => React.ReactElement) | undefined;
  title: string;
  subtitle?: string | undefined;
  tag?: string | undefined;
  healthRatio?: {
    goodPercent: number;
    damagedPercent: number;
    goodLabel?: string;
    damagedLabel?: string;
  };
  leftStat: SummaryCardStat;
  rightStat: SummaryCardStat | { dateText: string; label: string; icon?: React.ReactNode };
  onPress?: (() => void) | undefined;
}

export interface SummarySectionConfig {
  heading: string;
  subtitle?: string;
  badge?: string;
  actionText?: string;
  onActionPress?: () => void;
  defaultIcon?: (props: { size: number; color: string }) => React.ReactElement;
  // Single card mode:
  icon?: (props: { size: number; color: string }) => React.ReactElement;
  title?: string;
  leftStat?: SummaryCardStat;
  rightStat?: SummaryCardStat | { dateText: string; label: string; icon?: React.ReactNode };
  // Multiple cards mode:
  items?: SummaryCardItem[];
  emptyText?: string;
}

export interface BrickModuleHubLayoutProps {
  title: string;
  subtitle: string;
  illustration: React.ReactNode;
  showBack?: boolean;
  onBack?: () => void;
  primaryAction?: {
    label: string;
    onPress: () => void;
  };
  toolsHeading: string;
  tools: ToolItemConfig[];
  stockSection?: SummarySectionConfig;
  recentSection?: SummarySectionConfig;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function BrickModuleHubLayout({
  title,
  subtitle,
  illustration,
  showBack = false,
  onBack,
  primaryAction,
  toolsHeading,
  tools,
  stockSection,
  recentSection,
  refreshing = false,
  onRefresh,
}: BrickModuleHubLayoutProps) {
  const refreshProps = onRefresh ? { refreshing, onRefresh } : {};
  const backProps = showBack && onBack ? { onBack } : {};

  return (
    <Screen
      style={styles.screenSafeArea}
      contentStyle={styles.screenContent}
      {...refreshProps}
    >
      {/* 1. Reusable Mint Screen Header */}
      <BrickScreenHeader
        title={title}
        subtitle={subtitle}
        illustration={illustration}
        showBack={showBack}
        delay={0}
        {...backProps}
      />

      {/* 2. Main Content Body */}
      <View style={styles.bodyContainer}>
        {/* Primary Full-Width Action Button */}
        {primaryAction ? (
          <MotionView delay={20} duration={240} translateY={6}>
            <PressableMotion
              scaleOnPress={0.98}
              style={styles.recordButton}
              onPress={primaryAction.onPress}
              accessibilityRole="button"
              accessibilityLabel={primaryAction.label}
            >
              <View style={styles.recordPlusCircle}>
                <View style={styles.plusIconH} />
                <View style={styles.plusIconV} />
              </View>
              <Text style={styles.recordButtonText}>{primaryAction.label}</Text>
            </PressableMotion>
          </MotionView>
        ) : null}

        {/* 3. Module Tools (2x2 Grid) */}
        <MotionView delay={40} duration={260} translateY={8}>
          <View style={styles.sectionHeaderSpacing}>
            <Text style={styles.sectionHeading}>{toolsHeading}</Text>
          </View>

          <View style={styles.toolsGrid}>
            {tools.map((tool) => {
              const ToolIcon = tool.icon;
              const accentColor = tool.accentColor ?? '#079447';
              const tileBg = tool.tileBg ?? '#E8F8F0';
              const tileBorder = tool.tileBorder ?? '#DCFCE7';

              return (
                <PressableMotion
                  key={tool.id}
                  scaleOnPress={0.97}
                  style={styles.toolCard}
                  onPress={tool.onPress}
                  accessibilityRole="button"
                  accessibilityLabel={`${tool.title}. ${tool.description.replace('\n', ' ')}`}
                >
                  {/* Top Row: Icon Tile + Subtle Chevron Circle */}
                  <View style={styles.toolCardTopRow}>
                    <View style={[styles.toolIconTile, { backgroundColor: tileBg, borderColor: tileBorder }]}>
                      <ToolIcon size={24} color={accentColor} />
                    </View>
                    <View style={styles.toolActionPill}>
                      <IconChevronRight size={13} color={accentColor} />
                    </View>
                  </View>

                  {/* Title & Description */}
                  <View style={styles.toolTextContainer}>
                    <Text style={styles.toolTitle} numberOfLines={1}>
                      {tool.title}
                    </Text>
                    <Text style={styles.toolDescription} numberOfLines={2}>
                      {tool.description}
                    </Text>
                  </View>
                </PressableMotion>
              );
            })}
          </View>
        </MotionView>

        {/* 4. First Section (Stock / Inventory) */}
        {stockSection ? (
          <MotionView delay={70} duration={260} translateY={8}>
            {renderSummarySection(stockSection)}
          </MotionView>
        ) : null}

        {/* 5. Second Section (Recent Activity / Purchases) */}
        {recentSection ? (
          <MotionView delay={100} duration={280} translateY={10}>
            {renderSummarySection(recentSection)}
          </MotionView>
        ) : null}
      </View>
    </Screen>
  );
}

function renderSummarySection(section: SummarySectionConfig) {
  // Resolve item list: either explicit items array or single card config
  const items: SummaryCardItem[] =
    section.items && section.items.length > 0
      ? section.items
      : section.title && section.leftStat && section.rightStat
      ? [
          {
            title: section.title,
            icon: section.icon ?? section.defaultIcon,
            leftStat: section.leftStat,
            rightStat: section.rightStat,
          },
        ]
      : [];

  return (
    <View style={styles.sectionWrapper}>
      <View style={styles.sectionHeaderBlock}>
        <View style={styles.sectionHeadingRow}>
          <View style={styles.headingTitleWithBadge}>
            <Text style={styles.sectionHeading}>{section.heading}</Text>
            {section.badge ? (
              <View style={styles.headingBadge}>
                <View style={styles.liveIndicatorDot} />
                <Text style={styles.headingBadgeText}>{section.badge}</Text>
              </View>
            ) : null}
          </View>

          {section.actionText && section.onActionPress ? (
            <PressableMotion scaleOnPress={0.96} onPress={section.onActionPress} style={styles.sectionActionBtn}>
              <Text style={styles.sectionActionText}>{section.actionText}</Text>
            </PressableMotion>
          ) : null}
        </View>
        {section.subtitle ? (
          <Text style={styles.sectionSubtitle}>{section.subtitle}</Text>
        ) : null}
      </View>

      {items.length > 0 ? (
        <View style={styles.cardsStack}>
          {items.map((item, idx) => {
            const IconRenderer = item.icon ?? section.defaultIcon ?? section.icon;
            const CardWrapper = item.onPress ? PressableMotion : View;
            const wrapperProps = item.onPress
              ? { scaleOnPress: 0.98, onPress: item.onPress }
              : {};

            return (
              <CardWrapper
                key={item.id ?? `card-${idx}`}
                style={styles.summaryCard}
                {...wrapperProps}
              >
                {/* Header of the Card: Icon + Title/Subtitle + Tag */}
                <View style={styles.summaryCardHeader}>
                  {IconRenderer ? (
                    <View style={styles.summaryIconTile}>
                      {IconRenderer({ size: 28, color: '#059669' })}
                    </View>
                  ) : null}

                  <View style={styles.summaryTitleCol}>
                    <Text style={styles.summaryBrickName} numberOfLines={1}>
                      {item.title}
                    </Text>
                    {item.subtitle ? (
                      <Text style={styles.summaryBrickSubtitle} numberOfLines={1}>
                        {item.subtitle}
                      </Text>
                    ) : null}
                  </View>

                  {item.tag ? (
                    <View style={styles.summaryTagBadge}>
                      <Text style={styles.summaryTagText}>{item.tag}</Text>
                    </View>
                  ) : item.onPress ? (
                    <View style={styles.cardChevronWrapper}>
                      <IconChevronRight size={15} color="#94A3B8" />
                    </View>
                  ) : null}
                </View>

                {/* Key Metrics Row */}
                <View style={styles.summaryStatsRow}>
                  {/* Left Stat */}
                  <View style={styles.statColumn}>
                    <Text
                      style={[
                        styles.statNumber,
                        { color: item.leftStat.color ?? '#059669' },
                      ]}
                    >
                      {item.leftStat.value}
                    </Text>
                    <Text style={styles.statLabel}>{item.leftStat.label}</Text>
                  </View>

                  {/* Vertical Divider */}
                  <View style={styles.statDivider} />

                  {/* Right Stat */}
                  {'dateText' in item.rightStat ? (
                    <View style={styles.statColumn}>
                      <View style={styles.dateHeaderRow}>
                        {item.rightStat.icon}
                        <Text style={styles.recordedDateText}>
                          {item.rightStat.dateText}
                        </Text>
                      </View>
                      <Text style={styles.statLabel}>{item.rightStat.label}</Text>
                    </View>
                  ) : (
                    <View style={styles.statColumn}>
                      <Text
                        style={[
                          styles.statNumber,
                          { color: item.rightStat.color ?? '#EA580C' },
                        ]}
                      >
                        {item.rightStat.value}
                      </Text>
                      <Text style={styles.statLabel}>{item.rightStat.label}</Text>
                    </View>
                  )}
                </View>

                {/* Quality / Health Ratio Progress Bar (if provided) */}
                {item.healthRatio ? (
                  <View style={styles.healthBarContainer}>
                    <View style={styles.healthBarTrack}>
                      <View
                        style={[
                          styles.healthBarGood,
                          { width: `${Math.max(4, Math.min(100, item.healthRatio.goodPercent))}%` },
                        ]}
                      />
                      {item.healthRatio.damagedPercent > 0 ? (
                        <View
                          style={[
                            styles.healthBarDamaged,
                            { width: `${Math.max(2, Math.min(100, item.healthRatio.damagedPercent))}%` },
                          ]}
                        />
                      ) : null}
                    </View>
                    <View style={styles.healthLabelsRow}>
                      <Text style={styles.healthGoodText}>
                        {item.healthRatio.goodLabel ?? `${item.healthRatio.goodPercent.toFixed(1)}% Good`}
                      </Text>
                      {item.healthRatio.damagedPercent > 0 ? (
                        <Text style={styles.healthDamageText}>
                          {item.healthRatio.damagedLabel ?? `${item.healthRatio.damagedPercent.toFixed(1)}% Breakage`}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ) : null}
              </CardWrapper>
            );
          })}
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyCardText}>
            {section.emptyText ?? 'No records available'}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screenSafeArea: {
    backgroundColor: '#C8EAD9',
  },
  screenContent: {
    padding: 0,
    backgroundColor: '#F8FAFC',
    flexGrow: 1,
    gap: 0,
  },
  bodyContainer: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 40,
    flexGrow: 1,
  },

  /* Primary Action Button */
  recordButton: {
    backgroundColor: '#059669',
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#047857',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    gap: 10,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 3,
    marginBottom: 4,
  },
  recordPlusCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  plusIconH: {
    position: 'absolute',
    width: 12,
    height: 2.4,
    borderRadius: 1.2,
    backgroundColor: '#059669',
  },
  plusIconV: {
    position: 'absolute',
    width: 2.4,
    height: 12,
    borderRadius: 1.2,
    backgroundColor: '#059669',
  },
  recordButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.2,
  },

  /* Headings */
  sectionWrapper: {
    marginTop: 22,
  },
  sectionHeaderSpacing: {
    marginTop: 20,
    marginBottom: 14,
  },
  sectionHeaderBlock: {
    marginBottom: 12,
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headingTitleWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  headingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 5,
  },
  liveIndicatorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  headingBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#059669',
  },
  sectionActionBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  sectionActionText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#059669',
  },
  sectionSubtitle: {
    fontSize: 13,
    fontWeight: '400',
    color: '#64748B',
    marginTop: 2,
  },

  /* 2x2 Tools Grid */
  toolsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  toolCard: {
    width: '48.1%',
    flexGrow: 1,
    minHeight: 144,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 15,
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1.5,
  },
  toolCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toolIconTile: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolActionPill: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolTextContainer: {
    marginTop: 12,
  },
  toolTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.2,
    marginBottom: 3,
  },
  toolDescription: {
    fontSize: 12,
    fontWeight: '400',
    color: '#64748B',
    lineHeight: 16.5,
  },

  /* Summary Cards Stack */
  cardsStack: {
    gap: 12,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 18,
    paddingVertical: 18,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  summaryCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  summaryIconTile: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  summaryTitleCol: {
    flex: 1,
    justifyContent: 'center',
  },
  summaryBrickName: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  summaryBrickSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  summaryTagBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  summaryTagText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  cardChevronWrapper: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#EDF2F7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  statColumn: {
    flex: 1,
    justifyContent: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
    lineHeight: 28,
  },
  statLabel: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 14,
  },
  dateHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  recordedDateText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.1,
  },
  healthBarContainer: {
    marginTop: 14,
    gap: 6,
  },
  healthBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F1F5F9',
    flexDirection: 'row',
    overflow: 'hidden',
  },
  healthBarGood: {
    height: '100%',
    backgroundColor: '#10B981',
    borderRadius: 3,
  },
  healthBarDamaged: {
    height: '100%',
    backgroundColor: '#F59E0B',
    borderRadius: 3,
  },
  healthLabelsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  healthGoodText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#059669',
  },
  healthDamageText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#D97706',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCardText: {
    fontSize: 13.5,
    color: '#94A3B8',
    fontWeight: '500',
  },
});
