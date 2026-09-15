import React from 'react';
import { View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuthAccessStore } from '@/core/auth/access-state';
import {
  IconHome,
  IconFactory,
  IconPieChart,
  IconUsers,
  IconGrid,
  IconTargetArrow,
} from '@/design-system/components/BrickIcons';

export default function TabsLayout() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const mode = useAuthAccessStore((state) => state.mode);
  const user = useAuthAccessStore((state) => state.user);
  if (mode !== 'OPERATIONAL' && mode !== 'OFFLINE_LAST_VERIFIED') return <Redirect href="/login" />;

  const bottomInset = insets.bottom;
  const isOwner = user?.role.name === 'Owner';

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: '#07833F',
        tabBarInactiveTintColor: '#64748B',
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: '#F0F2F5',
          borderTopWidth: 1,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          height: 60 + bottomInset,
          paddingBottom: Math.max(bottomInset, 8),
          paddingTop: 6,
          shadowColor: '#0F172A',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.04,
          shadowRadius: 16,
          elevation: 4,
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
          marginTop: 1,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('navigation.home'),
          tabBarIcon: ({ color, focused }) => (
            <View style={{ alignItems: 'center', justifyContent: 'center' }}>
              {focused && (
                <View
                  style={{
                    position: 'absolute',
                    top: -8,
                    width: 38,
                    height: 3.5,
                    backgroundColor: '#07833F',
                    borderRadius: 2,
                  }}
                />
              )}
              <IconHome size={24} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="operations"
        options={{
          title: t('navigation.operations'),
          tabBarIcon: ({ color, focused }) => (
            <View style={{ alignItems: 'center', justifyContent: 'center' }}>
              {focused && (
                <View
                  style={{
                    position: 'absolute',
                    top: -8,
                    width: 38,
                    height: 3.5,
                    backgroundColor: '#07833F',
                    borderRadius: 2,
                  }}
                />
              )}
              <IconFactory size={24} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="accounts"
        options={{
          title: t('navigation.accounts'),
          tabBarIcon: ({ color, focused }) => (
            <View style={{ alignItems: 'center', justifyContent: 'center' }}>
              {focused && (
                <View
                  style={{
                    position: 'absolute',
                    top: -8,
                    width: 38,
                    height: 3.5,
                    backgroundColor: '#07833F',
                    borderRadius: 2,
                  }}
                />
              )}
              <IconPieChart size={24} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="people"
        options={{
          title: t('navigation.people'),
          tabBarIcon: ({ color, focused }) => (
            <View style={{ alignItems: 'center', justifyContent: 'center' }}>
              {focused && (
                <View
                  style={{
                    position: 'absolute',
                    top: -8,
                    width: 38,
                    height: 3.5,
                    backgroundColor: '#07833F',
                    borderRadius: 2,
                  }}
                />
              )}
              <IconUsers size={24} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="control"
        options={{
          ...(isOwner ? {} : { href: null }),
          title: t('navigation.control', { defaultValue: 'Control' }),
          tabBarIcon: ({ color, focused }) => (
            <View style={{ alignItems: 'center', justifyContent: 'center' }}>
              {focused && (
                <View
                  style={{
                    position: 'absolute',
                    top: -8,
                    width: 38,
                    height: 3.5,
                    backgroundColor: '#07833F',
                    borderRadius: 2,
                  }}
                />
              )}
              <IconTargetArrow size={24} color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: t('navigation.more'),
          tabBarIcon: ({ color, focused }) => (
            <View style={{ alignItems: 'center', justifyContent: 'center' }}>
              {focused && (
                <View
                  style={{
                    position: 'absolute',
                    top: -8,
                    width: 38,
                    height: 3.5,
                    backgroundColor: '#07833F',
                    borderRadius: 2,
                  }}
                />
              )}
              <IconGrid size={24} color={color} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}
