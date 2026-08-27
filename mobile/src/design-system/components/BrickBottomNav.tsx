import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PressableMotion } from '../motion';
import {
  IconHome,
  IconFactory,
  IconPieChart,
  IconUsers,
  IconGrid,
} from './BrickIcons';

export type TabKey = 'home' | 'operations' | 'accounts' | 'people' | 'more';

export interface BrickBottomNavProps {
  activeTab?: TabKey;
  style?: StyleProp<ViewStyle>;
}

export function BrickBottomNav({ activeTab = 'home', style }: BrickBottomNavProps) {
  const { t } = useTranslation();

  const tabs: { key: TabKey; labelKey: string; defaultLabel: string; route: string; icon: (props: { size: number; color: string }) => React.ReactElement }[] = [
    {
      key: 'home',
      labelKey: 'navigation.home',
      defaultLabel: 'Home',
      route: '/(tabs)',
      icon: (props) => <IconHome {...props} />,
    },
    {
      key: 'operations',
      labelKey: 'navigation.operations',
      defaultLabel: 'Operations',
      route: '/(tabs)/operations',
      icon: (props) => <IconFactory {...props} />,
    },
    {
      key: 'accounts',
      labelKey: 'navigation.accounts',
      defaultLabel: 'Accounts',
      route: '/(tabs)/accounts',
      icon: (props) => <IconPieChart {...props} />,
    },
    {
      key: 'people',
      labelKey: 'navigation.people',
      defaultLabel: 'People',
      route: '/(tabs)/people',
      icon: (props) => <IconUsers {...props} />,
    },
    {
      key: 'more',
      labelKey: 'navigation.more',
      defaultLabel: 'More',
      route: '/(tabs)/more',
      icon: (props) => <IconGrid {...props} />,
    },
  ];

  return (
    <>
      <View style={[styles.bottomTabContainer, style]}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          const IconComp = tab.icon;
          const label = t(tab.labelKey, { defaultValue: tab.defaultLabel });
          const color = isActive ? '#0D8A58' : '#64748B';

          return (
            <PressableMotion
              key={tab.key}
              style={styles.tabItem}
              scaleOnPress={0.95}
              onPress={() => router.push(tab.route as any)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={label}
            >
              {isActive && <View style={styles.activeTabTopBar} />}
              <IconComp size={22} color={color} />
              <Text style={isActive ? styles.activeTabLabel : styles.inactiveTabLabel}>
                {label}
              </Text>
            </PressableMotion>
          );
        })}
      </View>
      <View style={styles.homeIndicatorWrapper}>
        <View style={styles.homeIndicatorBar} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  bottomTabContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 68,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F0F2F5',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingBottom: 10,
    paddingTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 3,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  activeTabTopBar: {
    position: 'absolute',
    top: -8,
    width: 36,
    height: 3.5,
    backgroundColor: '#0D8A58',
    borderRadius: 2,
  },
  activeTabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0D8A58',
    marginTop: 2,
  },
  inactiveTabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  homeIndicatorWrapper: {
    position: 'absolute',
    bottom: 4,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  homeIndicatorBar: {
    width: 134,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#0F172A',
    opacity: 0.2,
  },
});
