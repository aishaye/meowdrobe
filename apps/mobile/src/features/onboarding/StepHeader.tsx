import { View } from 'react-native'
import { stepLabel, type OnboardingStep } from '@/lib/onboarding'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'

export function StepHeader({ step, onSkip }: { step: OnboardingStep; onSkip: () => void }) {
  const t = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: t.spacing(4) }}>
      <Text variant="label">{stepLabel(step)}</Text>
      <Button label="Skip" variant="ghost" onPress={onSkip} />
    </View>
  )
}
