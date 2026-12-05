import { View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'

export function Skeleton({ height, width, style }: { height: number; width?: number | `${number}%`; style?: StyleProp<ViewStyle> }) {
  const t = useTheme()
  return <View accessibilityLabel="Loading" style={[{ height, width: width ?? '100%', borderRadius: t.radius.card, backgroundColor: t.colors.primarySoft }, style]} />
}
