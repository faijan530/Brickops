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
  iconColor?: string | undefined;
  iconBg?: string | undefined;
  iconBorder?: string | undefined;
  title: string;
  subtitle?: string | undefined;
  tag?: string | undefined;
  tagColor?: string | undefined;
  tagBg?: string | undefined;
  tagBorder?: string | undefined;
  healthRatio?: {
    goodPercent: number;
    damagedPercent: number;
    goodLabel?: string | undefined;
    damagedLabel?: string | undefined;
  } | undefined;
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
                      <ToolIcon size={17} color={accentColor} />
                    </View>
                    <View style={styles.toolActionPill}>
                      <IconChevronRight size={10} color={accentColor} />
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
                    <View
                      style={[
                        styles.summaryIconTile,
                        item.iconBg ? { backgroundColor: item.iconBg } : undefined,
                        item.iconBorder ? { borderColor: item.iconBorder } : undefined,
                      ]}
                    >
                      {IconRenderer({ size: 18, color: item.iconColor ?? '#059669' })}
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

                  <View style={styles.cardHeaderRightRow}>
                    {item.tag ? (
                      <View
                        style={[
                          styles.summaryTagBadge,
                          item.tagBg ? { backgroundColor: item.tagBg } : undefined,
                          item.tagBorder ? { borderColor: item.tagBorder, borderWidth: 1 } : undefined,
                        ]}
                      >
                        <Text
                          style={[
                            styles.summaryTagText,
                            item.tagColor ? { color: item.tagColor } : undefined,
                          ]}
                        >
                          {item.tag}
                        </Text>
                      </View>
                    ) : null}
                    {item.onPress ? (
                      <View style={styles.cardChevronWrapper}>
                        <IconChevronRight size={12} color="#94A3B8" />
                      </View>
                    ) : null}
                  </View>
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
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 24,
    flexGrow: 1,
  },

  /* Primary Action Button */
  recordButton: {
    backgroundColor: '#059669',
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#047857',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    gap: 8,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 2,
    marginBottom: 0,
  },
  recordPlusCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 1.5,
    elevation: 1,
  },
  plusIconH: {
    position: 'absolute',
    width: 9,
    height: 1.8,
    borderRadius: 0.9,
    backgroundColor: '#059669',
  },
  plusIconV: {
    position: 'absolute',
    width: 1.8,
    height: 9,
    borderRadius: 0.9,
    backgroundColor: '#059669',
  },
  recordButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },

  /* Headings */
  sectionWrapper: {
    marginTop: 12,
  },
  sectionHeaderSpacing: {
    marginTop: 11,
    marginBottom: 6,
  },
  sectionHeaderBlock: {
    marginBottom: 6,
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headingTitleWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionHeading: {
    fontSize: 15,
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
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 4,
  },
  liveIndicatorDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#10B981',
  },
  headingBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#059669',
  },
  sectionActionBtn: {
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  sectionActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },
  sectionSubtitle: {
    fontSize: 11,
    fontWeight: '400',
    color: '#64748B',
    marginTop: 1,
  },

  /* 2x2 Tools Grid */
  toolsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  toolCard: {
    width: '48.6%',
    flexGrow: 1,
    minHeight: 80,
    backgroundColor: '#FFFFFF',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 10,
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  toolCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toolIconTile: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolActionPill: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolTextContainer: {
    marginTop: 5,
  },
  toolTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.2,
    marginBottom: 1,
  },
  toolDescription: {
    fontSize: 10,
    fontWeight: '400',
    color: '#64748B',
    lineHeight: 13.5,
  },

  /* Summary Cards Stack */
  cardsStack: {
    gap: 7,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1,
  },
  summaryCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  summaryIconTile: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 9,
  },
  summaryTitleCol: {
    flex: 1,
    justifyContent: 'center',
  },
  summaryBrickName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  summaryBrickSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 1,
  },
  cardHeaderRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  summaryTagBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  summaryTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  cardChevronWrapper: {
    width: 20,
    height: 20,
    borderRadius: 10,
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
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6.5,
  },
  statColumn: {
    flex: 1,
    justifyContent: 'center',
  },
  statNumber: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: -0.2,
    lineHeight: 19,
  },
  statLabel: {
    fontSize: 10.5,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 1,
  },
  statDivider: {
    width: 1,
    height: 20,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 8,
  },
  dateHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  recordedDateText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: -0.1,
  },
  healthBarContainer: {
    marginTop: 6,
    gap: 3,
  },
  healthBarTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#F1F5F9',
    flexDirection: 'row',
    overflow: 'hidden',
  },
  healthBarGood: {
    height: '100%',
    backgroundColor: '#10B981',
    borderRadius: 2,
  },
  healthBarDamaged: {
    height: '100%',
    backgroundColor: '#F59E0B',
    borderRadius: 2,
  },
  healthLabelsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  healthGoodText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#059669',
  },
  healthDamageText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#D97706',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCardText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '500',
  },
});
