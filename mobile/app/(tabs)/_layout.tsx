import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { colors } from '@/design-system/tokens';

export default function TabsLayout() {
  const { t } = useTranslation();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { minHeight: 64, paddingTop: 6, paddingBottom: 8 },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' }
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('navigation.home') }} />
      <Tabs.Screen name="operations" options={{ title: t('navigation.operations') }} />
      <Tabs.Screen name="accounts" options={{ title: t('navigation.accounts') }} />
      <Tabs.Screen name="people" options={{ title: t('navigation.people') }} />
      <Tabs.Screen name="more" options={{ title: t('navigation.more') }} />
    </Tabs>
  );
}
