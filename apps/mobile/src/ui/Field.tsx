import { TextInput, View, type TextInputProps } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from './Text'

export interface FieldProps extends Pick<TextInputProps, 'value' | 'onChangeText' | 'placeholder' | 'autoFocus' | 'multiline' | 'onSubmitEditing' | 'returnKeyType' | 'autoCapitalize' | 'keyboardType' | 'textContentType' | 'autoComplete'> {
  label: string
  error?: string | null
  testID?: string
}

export function Field({ label, error, testID, multiline, ...input }: FieldProps) {
  const t = useTheme()
  return (
    <View style={{ gap: t.spacing(1) }}>
      <Text variant="label">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        testID={testID}
        multiline={multiline}
        placeholderTextColor={t.colors.textSecondary}
        style={{
          minHeight: multiline ? 88 : t.touchTarget,
          paddingHorizontal: t.spacing(3),
          paddingVertical: t.spacing(2),
          borderRadius: t.radius.field,
          borderWidth: 1,
          borderColor: error ? t.colors.danger : t.colors.border,
          backgroundColor: t.colors.surface,
          color: t.colors.text,
          fontFamily: t.typography.body.fontFamily,
          fontSize: t.typography.body.fontSize,
          textAlignVertical: multiline ? 'top' : 'center',
        }}
        {...input}
      />
      {error ? <Text variant="secondary" style={{ color: t.colors.danger }}>{error}</Text> : null}
    </View>
  )
}
