import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/components/TabBar';
import { useAuth } from '@/lib/auth';

export default function TabsLayout() {
  const { session } = useAuth();
  if (!session) return <Redirect href="/sign-in" />;

  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="prompts" />
      <Tabs.Screen name="bites" />
      <Tabs.Screen name="me" />
    </Tabs>
  );
}
