import { Pressable } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from './Text'

export interface ChipProps {
  label: string
  selected?: boolean
  onPress: () => void
  testID?: string
}

export function Chip({ label, selected = false, onPress, testID }: ChipProps) {
  const t = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      testID={testID}
      hitSlop={6}
      style={({ pressed }) => ({
        minHeight: 36,
        paddingHorizontal: t.spacing(3),
        borderRadius: t.radius.chip,
        borderWidth: 1,
        borderColor: selected ? t.colors.primary : t.colors.border,
        backgroundColor: selected ? t.colors.primarySoft : t.colors.surface,
        justifyContent: 'center',
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text variant="secondary" style={{ color: selected ? t.colors.primaryStrong : t.colors.text }}>{label}</Text>
    </Pressable>
  )
}
