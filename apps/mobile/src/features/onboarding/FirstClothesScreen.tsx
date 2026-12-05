import { useRouter } from 'expo-router'
import { View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { MeowdrobeMascot } from '@/features/mascot/MeowdrobeMascot'
import { lineFor } from '@/features/mascot/messages'
import { useStartIntake } from '@/features/intake/useStartIntake'
import { useOnboarding } from './OnboardingProvider'
import { StepHeader } from './StepHeader'

export function FirstClothesScreen() {
  const t = useTheme()
  const router = useRouter()
  const { dismiss } = useOnboarding()
  // Онбординг кончается здесь. Гейт снимается только после выбора фото: иначе Home с туром
  // появится под открытой галереей. Отмена или отказ в доступе оставляют пользователя на шаге.
  const dismissAndSettle = async () => {
    await dismiss()
    // Даём гейту Stack.Protected примениться, прежде чем навигировать.
    await new Promise<void>((resolve) => setTimeout(resolve, 0))
  }
  // Явно уходим на Home и кладём проверку вещи поверх (push): после сохранения назад ведёт на Home с туром.
  const start = useStartIntake({ beforeOpen: async () => { await dismissAndSettle(); router.replace('/') }, open: 'push' })
  const then = (action: () => Promise<void> | void) => async () => {
    await dismissAndSettle()
    await action()
  }
  const toHome = async () => router.replace('/')
  return (
    <Screen>
      <StepHeader step="first-clothes" onSkip={() => void then(toHome)()} />
      <MeowdrobeMascot state="photographing" size={110} message={lineFor('photographing')} />
      <Text variant="display" style={{ marginTop: t.spacing(4) }}>Add your first clothes</Text>
      <Text variant="secondary" style={{ marginTop: t.spacing(1) }}>One or two items is a fine start.</Text>
      <View style={{ marginTop: t.spacing(6), gap: t.spacing(3) }}>
        <Button label="Take a photo" onPress={() => void start.takePhoto()} loading={start.busy === 'camera'} />
        <Button label="Choose from photos" variant="secondary" onPress={() => void start.pickOne()} loading={start.busy === 'gallery'} />
        <Button label="Capture several together" variant="secondary" onPress={() => void start.snapshot()} loading={start.busy === 'snapshot'} />
        <Button label="Add manually" variant="ghost" onPress={() => void then(async () => router.replace('/intake/choose'))()} />
      </View>
    </Screen>
  )
}
