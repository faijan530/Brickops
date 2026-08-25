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
}

export interface SummaryCardStat {
  value: string;
  label: string;
  color?: string;
}

export interface SummaryCardItem {
  id?: string | undefined;
  icon?: ((props: { size: number; color: string }) => React.ReactElement) | undefined;
  title: string;
  subtitle?: string | undefined;
  leftStat: SummaryCardStat;
  rightStat: SummaryCardStat | { dateText: string; label: string; icon?: React.ReactNode };
  onPress?: (() => void) | undefined;
}

export interface SummarySectionConfig {
  heading: string;
  subtitle?: string;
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
  stockSection: SummarySectionConfig;
  recentSection: SummarySectionConfig;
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
              return (
                <PressableMotion
                  key={tool.id}
                  scaleOnPress={0.98}
                  style={styles.toolCard}
                  onPress={tool.onPress}
                  accessibilityRole="button"
                  accessibilityLabel={`${tool.title}. ${tool.description.replace('\n', ' ')}`}
                >
                  {/* Pale Mint Icon Tile */}
                  <View style={styles.toolIconTile}>
                    <ToolIcon size={26} color="#079447" />
                  </View>

                  {/* Title & Description */}
                  <View style={styles.toolTextContainer}>
                    <Text style={styles.toolTitle} numberOfLines={2}>
                      {tool.title}
                    </Text>
                    <Text style={styles.toolDescription} numberOfLines={2}>
                      {tool.description}
                    </Text>
                  </View>

                  {/* Green Chevron */}
                  <View style={styles.toolChevronWrapper}>
                    <IconChevronRight size={16} color="#079447" />
                  </View>
                </PressableMotion>
              );
            })}
          </View>
        </MotionView>

        {/* 4. First Section (Stock / Inventory) */}
        <MotionView delay={70} duration={260} translateY={8}>
          {renderSummarySection(stockSection)}
        </MotionView>

        {/* 5. Second Section (Recent Activity / Purchases) */}
        <MotionView delay={100} duration={280} translateY={10}>
          {renderSummarySection(recentSection)}
        </MotionView>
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
          <Text style={styles.sectionHeading}>{section.heading}</Text>
          {section.actionText && section.onActionPress ? (
            <PressableMotion scaleOnPress={0.96} onPress={section.onActionPress}>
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
                {IconRenderer ? (
                  <View style={styles.summaryIconTile}>
                    {IconRenderer({ size: 34, color: '#079447' })}
                  </View>
                ) : null}

                <View style={styles.summaryContentArea}>
                  <Text style={styles.summaryBrickName} numberOfLines={1}>
                    {item.title}
                  </Text>

                  <View style={styles.summaryStatsRow}>
                    {/* Left Stat */}
                    <View style={styles.statColumn}>
                      <Text
                        style={[
                          styles.statNumber,
                          { color: item.leftStat.color ?? '#079447' },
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
                </View>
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
    backgroundColor: '#F8F9FA',
    flexGrow: 1,
    gap: 0,
  },
  bodyContainer: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 32,
    flexGrow: 1,
  },

  /* Primary Action Button */
  recordButton: {
    backgroundColor: '#079447',
    height: 48,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    gap: 8,
    shadowColor: '#079447',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 4,
  },
  recordPlusCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  plusIconH: {
    position: 'absolute',
    width: 11,
    height: 2.2,
    borderRadius: 1.1,
    backgroundColor: '#079447',
  },
  plusIconV: {
    position: 'absolute',
    width: 2.2,
    height: 11,
    borderRadius: 1.1,
    backgroundColor: '#079447',
  },
  recordButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },

  /* Headings */
  sectionWrapper: {
    marginTop: 20,
  },
  sectionHeaderSpacing: {
    marginTop: 18,
    marginBottom: 12,
  },
  sectionHeaderBlock: {
    marginBottom: 12,
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '700',
    color: '#07152F',
    letterSpacing: -0.2,
  },
  sectionActionText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#079447',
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
    minHeight: 138,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 14,
    justifyContent: 'space-between',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  toolIconTile: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolTextContainer: {
    marginTop: 10,
    flex: 1,
    justifyContent: 'center',
  },
  toolTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#07152F',
    letterSpacing: -0.1,
    lineHeight: 19,
    marginBottom: 3,
  },
  toolDescription: {
    fontSize: 12.5,
    fontWeight: '400',
    color: '#64748B',
    lineHeight: 16.5,
  },
  toolChevronWrapper: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Summary Cards Stack */
  cardsStack: {
    gap: 12,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    paddingHorizontal: 16,
    paddingVertical: 16,
    minHeight: 104,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  summaryIconTile: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: '#E8F8F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  summaryContentArea: {
    flex: 1,
    justifyContent: 'center',
  },
  summaryBrickName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#07152F',
    letterSpacing: -0.2,
    marginBottom: 6,
  },
  summaryStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statColumn: {
    justifyContent: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
    lineHeight: 27,
  },
  statLabel: {
    fontSize: 13,
    fontWeight: '400',
    color: '#64748B',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 34,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 24,
  },
  dateHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  recordedDateText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#07152F',
    letterSpacing: -0.1,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#ECEEF2',
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCardText: {
    fontSize: 13.5,
    color: '#94A3B8',
    fontWeight: '500',
  },
});
