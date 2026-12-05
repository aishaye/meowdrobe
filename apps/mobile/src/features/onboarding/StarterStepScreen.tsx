import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useItems } from '@/features/closet/useItems'
import { MeowdrobeMascot } from '@/features/mascot/MeowdrobeMascot'
import { STARTER_DONE, lineFor } from '@/features/mascot/messages'
import { resolveMascotState } from '@/features/mascot/states'
import { useMascotReaction } from '@/features/mascot/useMascotReaction'
import { addLabel, StarterPicker } from '@/features/starter/StarterPicker'
import { useAddStarterItems, useOwnedStarterIds } from '@/features/starter/useAddStarterItems'
import { StepHeader } from './StepHeader'

/** Необязательный шаг онбординга перед последним: выбрать базовые вещи, которые уже есть. */
export function StarterStepScreen() {
  const t = useTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const itemsQ = useItems()
  const owned = useOwnedStarterIds(itemsQ.data)
  const add = useAddStarterItems()
  const { reaction, reactionMessage, react } = useMascotReaction()
  const [selected, setSelected] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const next = () => router.push('/first-clothes')

  const confirm = () => {
    if (!selected.length) return
    setError(null)
    add.mutate(selected, {
      // Короткая радость кошки, затем следующий шаг (переход по окончании реакции).
      onSuccess: () => react('celebrating', STARTER_DONE, next),
      onError: (e) => setError(describeError(e)),
    })
  }

  const state = resolveMascotState({ screen: 'starter', error: !!error, reaction })
  const message = error ?? reactionMessage ?? lineFor(state)

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.background }}>
      <Screen>
        <StepHeader step="starter" onSkip={next} />
        <Text variant="display">{"Let's build your starter wardrobe."}</Text>
        <Text variant="secondary" style={{ marginTop: t.spacing(1) }}>Select the essentials you already own. You can always add more later.</Text>
        <MeowdrobeMascot state={state} size={92} message={message} style={{ marginTop: t.spacing(4) }} />
        <View style={{ marginTop: t.spacing(4), paddingBottom: t.spacing(24) }}>
          <StarterPicker selected={selected} onChange={setSelected} owned={owned} />
        </View>
      </Screen>
      <View style={{ position: 'absolute', left: t.spacing(4), right: t.spacing(4), bottom: insets.bottom + t.spacing(3), gap: t.spacing(2) }}>
        <Button label={error ? 'Try again' : addLabel(selected.length)} onPress={confirm} disabled={!selected.length || reaction === 'celebrating'} loading={add.isPending} testID="starter-add" />
      </View>
    </View>
  )
}
