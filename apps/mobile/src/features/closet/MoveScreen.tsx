import { useLocalSearchParams, useRouter } from 'expo-router'
import { View } from 'react-native'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { useLocations } from '@/features/locations/useLocations'
import { useMoveItems } from './useItemActions'

/** Form sheet «Move to…». Параметр `ids`: id вещей через запятую. */
export function MoveScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const { ids = '' } = useLocalSearchParams<{ ids?: string }>()
  const itemIds = ids.split(',').filter(Boolean)
  const { data: locations = [] } = useLocations()
  const move = useMoveItems()

  const pick = (locationId: string | null) => {
    if (move.isPending) return
    move.mutate(
      { ids: itemIds, locationId },
      {
        onSuccess: () => {
          toast.show({ message: itemIds.length === 1 ? 'Moved' : `${itemIds.length} items moved` })
          router.back()
        },
        onError: (e) => toast.show({ message: describeError(e) }),
      },
    )
  }

  return (
    <Screen scroll={false}>
      <Text variant="title">Move to</Text>
      {itemIds.length === 0 ? (
        <View style={{ marginTop: t.spacing(4), gap: t.spacing(4) }}>
          <Text variant="secondary">Nothing to move.</Text>
          <Button label="Back" variant="ghost" onPress={() => router.back()} />
        </View>
      ) : (
        <>
      <Text variant="secondary" style={{ marginTop: t.spacing(1) }}>{`${itemIds.length} ${itemIds.length === 1 ? 'item' : 'items'}`}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2), marginTop: t.spacing(4) }}>
        {locations.map((l) => (
          <Chip key={l.id} label={l.name} onPress={() => pick(l.id)} />
        ))}
        <Chip label="No place" onPress={() => pick(null)} />
      </View>
      {locations.length === 0 ? <Text variant="secondary" style={{ marginTop: t.spacing(4) }}>You have no places yet. Add one in Closet → Places.</Text> : null}
        </>
      )}
    </Screen>
  )
}
