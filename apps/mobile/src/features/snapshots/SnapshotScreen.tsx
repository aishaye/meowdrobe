import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { IconButton } from '@/ui/IconButton'
import { ListState } from '@/ui/ListState'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { confirm } from '@/ui/confirm'
import { ItemCard } from '@/features/closet/ItemCard'
import { StorageImage } from '@/features/closet/StorageImage'
import { useItems } from '@/features/closet/useItems'
import { useIntake } from '@/features/intake/IntakeProvider'
import { useLocations } from '@/features/locations/useLocations'
import { useRemoveSnapshot, useSnapshot } from './useSnapshots'

export function SnapshotScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const intake = useIntake()
  const { id } = useLocalSearchParams<{ id: string }>()
  const snapQ = useSnapshot(id)
  const { data: locations = [] } = useLocations()
  const { data: items = [] } = useItems()
  const remove = useRemoveSnapshot()
  const [deleting, setDeleting] = useState(false)
  const snap = snapQ.data ?? null
  const derived = items.filter((i) => i.sourceSnapshotId === id)
  const place = snap ? locations.find((l) => l.id === snap.locationId)?.name ?? 'Unknown place' : ''

  const addFromPhoto = () => {
    if (!snap) return
    intake.start({ mode: 'single', images: [], source: 'snapshot', sourceSnapshotId: snap.id, defaultLocationId: snap.locationId })
    router.push('/intake/review')
  }

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/closet'))

  const onDelete = async () => {
    if (!snap || deleting || remove.isPending) return
    setDeleting(true)
    try {
      const ok = await confirm({ title: 'Delete this snapshot?', message: derived.length > 0 ? `${derived.length} ${derived.length === 1 ? 'item' : 'items'} added from it stay in your wardrobe.` : 'This cannot be undone.', confirmLabel: 'Delete', destructive: true })
      if (!ok) return
      remove.mutate(snap, { onSuccess: () => { toast.show({ message: 'Snapshot deleted' }); goBack() }, onError: (e) => toast.show({ message: describeError(e) }) })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="chevron-back" label="Back" onPress={goBack} />
        {snap ? <IconButton name="trash-outline" label="Delete snapshot" disabled={deleting || remove.isPending} onPress={() => void onDelete()} /> : null}
      </View>
      <ListState
        status={snapQ.isPending ? 'pending' : snapQ.isError ? 'error' : snap ? 'ready' : 'empty'}
        error={snapQ.error ? describeError(snapQ.error) : null}
        onRetry={() => snapQ.refetch()}
        empty={<EmptyState title="This snapshot is gone." action={{ label: 'Back to Closet', onPress: () => router.replace('/closet') }} />}
        skeletonRows={2}
      >
        {snap ? (
          <View style={{ gap: t.spacing(4), marginTop: t.spacing(2) }}>
            <StorageImage path={snap.storagePath} alt={snap.note ?? 'Snapshot'} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: t.radius.card }} />
            <Text variant="label">{place}</Text>
            <Text variant="display">{snap.note ?? 'Snapshot'}</Text>
            <Text variant="secondary">Items on this photo aren't searchable until you add them one by one</Text>
            <Button label="Add item from this photo" onPress={addFromPhoto} />
            <Text variant="title">{`Added from this photo · ${derived.length}`}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(3) }}>
              {derived.map((item) => (
                <View key={item.id} style={{ width: '47%' }}>
                  <ItemCard item={item} onPress={() => router.push({ pathname: '/closet/item/[id]', params: { id: item.id } })} />
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </ListState>
    </Screen>
  )
}
