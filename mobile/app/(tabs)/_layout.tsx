import { Redirect, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuthAccessStore } from '@/core/auth/access-state';

export default function TabsLayout() {
  const { t } = useTranslation();
  const mode = useAuthAccessStore((state) => state.mode);
  if (mode !== 'OPERATIONAL' && mode !== 'OFFLINE_LAST_VERIFIED') return <Redirect href="/" />;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarHideOnKeyboard: true }}>
      <Tabs.Screen name="index" options={{ title: t('navigation.home') }} />
      <Tabs.Screen name="operations" options={{ title: t('navigation.operations') }} />
      <Tabs.Screen name="accounts" options={{ title: t('navigation.accounts') }} />
      <Tabs.Screen name="people" options={{ title: t('navigation.people') }} />
      <Tabs.Screen name="more" options={{ title: t('navigation.more') }} />
    </Tabs>
  );
}
