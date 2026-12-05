import { Image } from 'expo-image'
import { starterIdOf } from '@/lib/item-traits'
import { starterById } from '@/features/starter/catalog'
import { AVAILABILITY_LABELS, CATEGORY_LABELS } from '@meowdrobe/db'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { colorLabel } from '@/lib/colors'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { EmptyState } from '@/ui/EmptyState'
import { IconButton } from '@/ui/IconButton'
import { ListState } from '@/ui/ListState'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { confirm } from '@/ui/confirm'
import { useLocations } from '@/features/locations/useLocations'
import { itemTitle } from './ItemCard'
import { StorageImage } from './StorageImage'
import { useDeleteItem } from './useItemActions'
import { useItem } from './useItems'

export function ItemDetailScreen() {
  const t = useTheme()
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  const itemQ = useItem(id)
  const { data: locations = [] } = useLocations()
  const deleteItem = useDeleteItem()
  const [deleting, setDeleting] = useState(false)
  const item = itemQ.data ?? null
  const place = item?.locationId ? locations.find((l) => l.id === item.locationId)?.name ?? 'Unknown place' : 'No place'

  const onDelete = async () => {
    if (!item || deleting) return
    setDeleting(true)
    try {
      const ok = await confirm({ title: `Delete ${itemTitle(item)}?`, message: 'You can undo this for a few seconds.', confirmLabel: 'Delete', destructive: true })
      if (!ok) return
      await deleteItem(item, { onArchived: () => router.back() })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="chevron-back" label="Back" onPress={() => router.back()} />
        {item ? (
          <View style={{ flexDirection: 'row' }}>
            <IconButton name="swap-horizontal-outline" label="Move" onPress={() => router.push({ pathname: '/item/move', params: { ids: item.id } })} />
            <IconButton name="pencil-outline" label="Edit" onPress={() => router.push({ pathname: '/closet/item/[id]/edit', params: { id: item.id } })} />
            <IconButton name="trash-outline" label="Delete" disabled={deleting} onPress={() => void onDelete()} />
          </View>
        ) : null}
      </View>
      <ListState
        status={itemQ.isPending ? 'pending' : itemQ.isError ? 'error' : item ? 'ready' : 'empty'}
        error={itemQ.error ? describeError(itemQ.error) : null}
        onRetry={() => itemQ.refetch()}
        empty={<EmptyState title="This item is gone." description="It was deleted or never existed." action={{ label: 'Back to Closet', onPress: () => router.replace('/closet') }} />}
        skeletonRows={2}
      >
        {item ? (
          <View style={{ gap: t.spacing(4), marginTop: t.spacing(2) }}>
            {!item.images[0] && starterById(starterIdOf(item)) ? (
              <View style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: t.radius.card, backgroundColor: '#F4F1F8', alignItems: 'center', justifyContent: 'center' }}>
                <Image source={starterById(starterIdOf(item))!.image} contentFit="contain" accessibilityLabel={itemTitle(item)} style={{ width: '82%', height: '82%' }} />
              </View>
            ) : item.images[0] ? (
              <StorageImage path={item.images[0].storagePath} alt={itemTitle(item)} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: t.radius.card }} />
            ) : (
              <View style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: t.radius.card, backgroundColor: t.colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="secondary">No photo yet</Text>
              </View>
            )}
            <Text variant="label">{CATEGORY_LABELS[item.category]}</Text>
            <Text variant="display">{itemTitle(item)}</Text>
            <Card style={{ gap: t.spacing(2) }}>
              <Row label="Place" value={place} />
              <Row label="Status" value={AVAILABILITY_LABELS[item.availability]} />
              {item.primaryColor ? <Row label="Colour" value={colorLabel(item.primaryColor) ?? item.primaryColor} /> : null}
              {item.brand ? <Row label="Brand" value={item.brand} /> : null}
              {item.notes ? <Row label="Notes" value={item.notes} /> : null}
              {item.sourceSnapshotId ? <Button label="Open the photo it came from" variant="ghost" onPress={() => router.push({ pathname: '/closet/snapshot/[id]', params: { id: item.sourceSnapshotId! } })} /> : null}
            </Card>
          </View>
        ) : null}
      </ListState>
    </Screen>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text variant="label">{label}</Text>
      <Text variant="body">{value}</Text>
    </View>
  )
}
