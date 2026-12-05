import { View, type ViewProps } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'

export function Card({ style, ...rest }: ViewProps) {
  const t = useTheme()
  return (
    <View
      style={[{ backgroundColor: t.colors.surface, borderRadius: t.radius.card, borderWidth: 1, borderColor: t.colors.border, padding: t.spacing(4) }, style]}
      {...rest}
    />
  )
}
