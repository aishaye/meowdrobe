import { Screen } from './Screen'
import { Text } from './Text'
import { useTheme } from '@/theme/ThemeProvider'
import { View } from 'react-native'

export function ComingSoon({ title, description }: { title: string; description: string }) {
  const t = useTheme()
  return (
    <Screen>
      <Text variant="display">{title}</Text>
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(2) }}>
        <Text variant="body">This section isn't ready yet.</Text>
        <Text variant="secondary">{description}</Text>
      </View>
    </Screen>
  )
}
