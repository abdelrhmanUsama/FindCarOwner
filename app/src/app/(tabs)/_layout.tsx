import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Platform, type ColorValue } from 'react-native';

import { colors } from '@/ui';

// Helper so the Ionicons color prop gets a plain string, not RN's wider ColorValue.
const asString = (color: ColorValue) => color as string;

/**
 * Bottom tab bar: Home, My Cars, Account.
 *
 * Headers are hidden here — each tab screen uses the shared `Heading` component
 * from ui.tsx, which fits the design system better than the stock navigator header.
 */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: 'transparent' },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
        tabBarStyle: {
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          borderTopWidth: 0,
          height: Platform.select({ ios: 86, default: 68 }),
          paddingTop: 8,
          paddingBottom: Platform.select({ ios: 28, default: 10 }),
          ...Platform.select({
            web: { boxShadow: '0 -4px 24px rgba(15, 18, 38, 0.1)' as const },
            ios: { shadowColor: colors.ink, shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.1, shadowRadius: 16 },
            default: { elevation: 12 },
          }),
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={24} color={asString(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="cars"
        options={{
          title: 'My Cars',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'car-sport' : 'car-sport-outline'} size={26} color={asString(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: 'Account',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'person-circle' : 'person-circle-outline'} size={26} color={asString(color)} />
          ),
        }}
      />
    </Tabs>
  );
}
