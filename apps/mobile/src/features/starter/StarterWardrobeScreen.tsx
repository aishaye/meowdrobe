import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { IconButton } from '@/ui/IconButton'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { useItems } from '@/features/closet/useItems'
import { MeowdrobeMascot } from '@/features/mascot/MeowdrobeMascot'
import { ITEM_ADDED, lineFor } from '@/features/mascot/messages'
import { resolveMascotState } from '@/features/mascot/states'
import { addLabel, StarterPicker } from './StarterPicker'
import { useAddStarterItems, useOwnedStarterIds } from './useAddStarterItems'

/** Starter Wardrobe после онбординга: открывается из Add clothes и из пустого шкафа. */
export function StarterWardrobeScreen() {
  const t = useTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const toast = useToast()
  const itemsQ = useItems()
  const owned = useOwnedStarterIds(itemsQ.data)
  const add = useAddStarterItems()
  const [selected, setSelected] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/closet'))

  const submit = () => {
    if (!selected.length) return
    setError(null)
    add.mutate(selected, {
      onSuccess: ({ added }) => {
        toast.show({ message: added > 0 ? `${ITEM_ADDED} ${added} ${added === 1 ? 'piece' : 'pieces'} added.` : 'Those are already in your closet.', mascot: 'happy' })
        goBack()
      },
      onError: (e) => setError(describeError(e)),
    })
  }

  const state = resolveMascotState({ screen: 'starter', error: !!error, processing: null })
  return (
    <View style={{ flex: 1, backgroundColor: t.colors.background }}>
      <Screen>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <IconButton name="close" label="Close" onPress={goBack} />
          <Text variant="label">Starter Wardrobe</Text>
          <View style={{ width: t.touchTarget }} />
        </View>
        <Text variant="display" style={{ marginTop: t.spacing(2) }}>Pick your essentials</Text>
        <Text variant="secondary" style={{ marginTop: t.spacing(1) }}>Select the basics you already own. They work like any other piece in your closet.</Text>
        <MeowdrobeMascot state={state} size={72} message={error ?? lineFor(state)} style={{ marginTop: t.spacing(4) }} />
        <View style={{ marginTop: t.spacing(4), paddingBottom: t.spacing(24) }}>
          <StarterPicker selected={selected} onChange={setSelected} owned={owned} />
        </View>
      </Screen>
      <View style={{ position: 'absolute', left: t.spacing(4), right: t.spacing(4), bottom: insets.bottom + t.spacing(3) }}>
        <Button label={error ? 'Try again' : addLabel(selected.length)} onPress={submit} disabled={!selected.length} loading={add.isPending} testID="starter-add" />
      </View>
    </View>
  )
}
