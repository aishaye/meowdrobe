import { useRouter } from 'expo-router'
import { View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { MeowdrobeMascot, SpeechBubble } from '@/features/mascot/MeowdrobeMascot'
import { ONBOARDING_INTRO } from '@/features/mascot/messages'
import { useOnboarding } from './OnboardingProvider'

export function WelcomeScreen() {
  const t = useTheme()
  const router = useRouter()
  const { dismiss } = useOnboarding()
  return (
    <Screen>
      <View style={{ alignItems: 'center', marginTop: t.spacing(10), gap: t.spacing(4) }}>
        <Text variant="label">meowdrobe</Text>
        <MeowdrobeMascot state="greeting" size={168} />
        <View style={{ alignSelf: 'stretch' }}>
          <SpeechBubble text={ONBOARDING_INTRO} tail="below" />
        </View>
        <Text variant="display" style={{ textAlign: 'center' }}>Welcome to Meowdrobe</Text>
        <Text variant="body" style={{ textAlign: 'center' }}>Add your clothes, keep them in places, and find them when you need them.</Text>
      </View>
      <View style={{ marginTop: t.spacing(10), gap: t.spacing(3) }}>
        <Button label="Get started" onPress={() => router.push('/preferences')} />
        <Button label="Explore first" variant="ghost" onPress={() => void dismiss().then(() => setTimeout(() => router.replace('/'), 0))} />
      </View>
    </Screen>
  )
}
