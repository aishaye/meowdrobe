import { Text as RNText, type TextProps } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'

type Variant = 'display' | 'title' | 'body' | 'secondary' | 'label'

export function Text({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  const t = useTheme()
  const color = variant === 'secondary' || variant === 'label' ? t.colors.textSecondary : t.colors.text
  return <RNText allowFontScaling maxFontSizeMultiplier={1.6} style={[t.typography[variant], { color }, style]} {...rest} />
}
