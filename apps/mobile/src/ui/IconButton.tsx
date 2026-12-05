import { Ionicons } from '@expo/vector-icons'
import { Pressable } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'

type IconName = keyof typeof Ionicons.glyphMap

export function IconButton({ name, label, onPress, testID, disabled = false }: { name: IconName; label: string; onPress: () => void; testID?: string; disabled?: boolean }) {
  const t = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ disabled }}
      testID={testID}
      hitSlop={8}
      style={({ pressed }) => ({ width: t.touchTarget, height: t.touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.chip, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 })}
    >
      <Ionicons name={name} size={22} color={t.colors.text} />
    </Pressable>
  )
}
