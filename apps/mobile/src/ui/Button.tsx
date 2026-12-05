import { ActivityIndicator, Pressable, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from './Text'

type Variant = 'primary' | 'secondary' | 'ghost'

export interface ButtonProps {
  label: string
  onPress: () => void
  variant?: Variant
  loading?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  testID?: string
}

export function Button({ label, onPress, variant = 'primary', loading = false, disabled = false, style, testID }: ButtonProps) {
  const t = useTheme()
  const inactive = disabled || loading
  const bg = variant === 'primary' ? t.colors.primary : variant === 'secondary' ? t.colors.primarySoft : 'transparent'
  const fg = variant === 'primary' ? t.colors.onPrimary : t.colors.primaryStrong
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        {
          minHeight: t.touchTarget,
          paddingHorizontal: t.spacing(5),
          borderRadius: t.radius.field,
          backgroundColor: bg,
          borderWidth: variant === 'ghost' ? 1 : 0,
          borderColor: t.colors.border,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          opacity: inactive ? 0.6 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text variant="body" style={{ color: fg, fontFamily: t.typography.title.fontFamily }}>{label}</Text>}
    </Pressable>
  )
}
