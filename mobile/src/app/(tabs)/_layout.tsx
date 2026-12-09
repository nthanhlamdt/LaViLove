/** Thanh 5 tab dưới cùng: Nhà · Hôm nay · Thử thách · Kỷ niệm · Chơi */
import { Tabs } from 'expo-router';
import { Icon, type IconName } from '@/components/Icon';
import { fonts } from '@/theme/colors';
import { useTheme } from '@/theme/theme';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Nhà', icon: 'home' },
  { name: 'today', title: 'Hôm nay', icon: 'sun' },
  { name: 'challenges', title: 'Thử thách', icon: 'flag' },
  { name: 'memories', title: 'Kỷ niệm', icon: 'image' },
  { name: 'play', title: 'Chơi', icon: 'gamepad' },
];

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 64, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: fonts.bodyBlack, fontSize: 11 },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{ title: t.title, tabBarIcon: ({ color }) => <Icon name={t.icon} color={String(color)} size={24} /> }}
        />
      ))}
    </Tabs>
  );
}
