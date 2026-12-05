import { View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Screen } from '@/ui/Screen'
import { HelpSection } from '@/features/help/HelpSection'
import { AccountSection } from './AccountSection'
import { DeleteAccountSection } from './DeleteAccountSection'

export function SettingsScreen() {
  const t = useTheme()
  return (
    <Screen>
      <View style={{ gap: t.spacing(4) }}>
        <AccountSection />
        <HelpSection />
        <DeleteAccountSection />
      </View>
    </Screen>
  )
}
