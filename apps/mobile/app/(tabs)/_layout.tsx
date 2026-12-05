import { Ionicons } from '@expo/vector-icons'
import { Tabs } from 'expo-router'
import { Pressable } from 'react-native'
import { TourTarget } from '@/features/tour/TourTarget'
import { useTheme } from '@/theme/ThemeProvider'

type IconName = keyof typeof Ionicons.glyphMap

const TABS: { name: string; title: string; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', title: 'Home', icon: 'home-outline', iconActive: 'home' },
  { name: 'closet', title: 'Closet', icon: 'shirt-outline', iconActive: 'shirt' },
  { name: 'plan', title: 'Plan', icon: 'calendar-outline', iconActive: 'calendar' },
  { name: 'style', title: 'Style', icon: 'color-palette-outline', iconActive: 'color-palette' },
  { name: 'friends', title: 'Friends', icon: 'people-outline', iconActive: 'people' },
]

export default function TabsLayout() {
  const t = useTheme()
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.colors.primary,
        tabBarInactiveTintColor: t.colors.textSecondary,
        tabBarStyle: { backgroundColor: t.colors.surface, borderTopColor: t.colors.border },
        tabBarLabelStyle: { fontFamily: t.typography.secondary.fontFamily, fontSize: 12 },
        tabBarShowLabel: true,
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarAccessibilityLabel: tab.title,
            tabBarButton: ({ children, style, onPress, onLongPress, 'aria-label': ariaLabel, 'aria-selected': ariaSelected, role, testID, accessibilityLabel, android_ripple, accessibilityLargeContentTitle }) => (
              <TourTarget name={tab.name === 'index' ? 'home' : tab.name} style={{ flex: 1 }}>
                <Pressable
                  role={role}
                  aria-label={ariaLabel ?? accessibilityLabel}
                  aria-selected={ariaSelected}
                  accessibilityLargeContentTitle={accessibilityLargeContentTitle}
                  android_ripple={android_ripple}
                  testID={testID}
                  onPress={onPress}
                  onLongPress={onLongPress}
                  style={style}
                >
                  {children}
                </Pressable>
              </TourTarget>
            ),
            tabBarIcon: ({ focused, size }) => <Ionicons name={focused ? tab.iconActive : tab.icon} color={focused ? t.colors.primary : t.colors.textSecondary} size={size} />,
          }}
        />
      ))}
    </Tabs>
  )
}
