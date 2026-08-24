import React from 'react';
import { View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuthAccessStore } from '@/core/auth/access-state';
import {
  IconHome,
  IconFactory,
  IconPieChart,
  IconUsers,
  IconGrid,
} from '@/design-system/components/BrickIcons';

export default function TabsLayout() {
  const { t } = useTranslation();
  const mode = useAuthAccessStore((state) => state.mode);
  if (mode !== 'OPERATIONAL' && mode !== 'OFFLINE_LAST_VERIFIED') return <Redirect href="/login" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: '#0D8A58',
        tabBarInactiveTintColor: '#64748B',
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: '#F0F2F5',
          borderTopWidth: 1,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          height: 68,
          paddingBottom: 10,
          paddingTop: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.03,
          shadowRadius: 6,
          elevation: 3,
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: -2,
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
                    width: 36,
                    height: 3.5,
                    backgroundColor: '#0D8A58',
                    borderRadius: 2,
                  }}
                />
              )}
              <IconHome size={22} color={color} />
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
                    width: 36,
                    height: 3.5,
                    backgroundColor: '#0D8A58',
                    borderRadius: 2,
                  }}
                />
              )}
              <IconFactory size={22} color={color} />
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
                    width: 36,
                    height: 3.5,
                    backgroundColor: '#0D8A58',
                    borderRadius: 2,
                  }}
                />
              )}
              <IconPieChart size={22} color={color} />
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
                    width: 36,
                    height: 3.5,
                    backgroundColor: '#0D8A58',
                    borderRadius: 2,
                  }}
                />
              )}
              <IconUsers size={22} color={color} />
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
                    width: 36,
                    height: 3.5,
                    backgroundColor: '#0D8A58',
                    borderRadius: 2,
                  }}
                />
              )}
              <IconGrid size={22} color={color} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}
