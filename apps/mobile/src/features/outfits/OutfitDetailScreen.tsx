import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { View, useWindowDimensions } from 'react-native'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { EmptyState } from '@/ui/EmptyState'
import { IconButton } from '@/ui/IconButton'
import { ListState } from '@/ui/ListState'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { confirm } from '@/ui/confirm'
import { ItemCard } from '@/features/closet/ItemCard'
import { useItems } from '@/features/closet/useItems'
import { useSignedUrls } from '@/features/closet/useSignedUrls'
import { OutfitBuilderScreen } from './OutfitBuilderScreen'
import { useOutfit, useRemoveOutfit } from './useOutfits'
import { OutfitCollage } from './OutfitCollage'

export function OutfitDetailScreen() {
  const t = useTheme()
  const { width } = useWindowDimensions()
  const router = useRouter()
  const toast = useToast()
  const { id, edit } = useLocalSearchParams<{ id: string; edit?: string }>()
  const outfitQ = useOutfit(id)
  const { data: items = [] } = useItems()
  const remove = useRemoveOutfit()
  const [deleting, setDeleting] = useState(false)
  const outfit = outfitQ.data ?? null
  const picked = outfit ? outfit.itemIds.flatMap((iid) => items.filter((i) => i.id === iid)) : []
  const urls = useSignedUrls(picked.flatMap((i) => (i.images[0] ? [i.images[0].storagePath] : [])))
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/plan/outfits'))

  if (outfit && edit === '1') return <OutfitBuilderScreen existing={outfit} />

  const onDelete = async () => {
    if (!outfit || deleting || remove.isPending) return
    setDeleting(true)
    try {
      const ok = await confirm({ title: `Delete ${outfit.name.trim() || 'this outfit'}?`, message: 'The items stay in your wardrobe.', confirmLabel: 'Delete', destructive: true })
      if (!ok) return
      remove.mutate(outfit.id, { onSuccess: () => { toast.show({ message: 'Outfit deleted' }); goBack() }, onError: (e) => toast.show({ message: describeError(e) }) })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="chevron-back" label="Back" onPress={goBack} />
        {outfit ? (
          <View style={{ flexDirection: 'row' }}>
            <IconButton name="pencil-outline" label="Edit" onPress={() => router.setParams({ edit: '1' })} />
            <IconButton name="trash-outline" label="Delete" disabled={deleting || remove.isPending} onPress={() => void onDelete()} />
          </View>
        ) : null}
      </View>
      <ListState
        status={outfitQ.isPending ? 'pending' : outfitQ.isError ? 'error' : outfit ? 'ready' : 'empty'}
        error={outfitQ.error ? describeError(outfitQ.error) : null}
        onRetry={() => outfitQ.refetch()}
        empty={<EmptyState title="This outfit is gone." action={{ label: 'Back to outfits', onPress: () => router.replace('/plan/outfits') }} />}
        skeletonRows={2}
      >
        {outfit ? (
          <View style={{ gap: t.spacing(4), marginTop: t.spacing(2) }}>
            <Text variant="label">Outfit</Text>
            <Text variant="display">{outfit.name.trim() || `${picked.length} ${picked.length === 1 ? 'item' : 'items'}`}</Text>
            {outfit.notes ? <Text variant="secondary">{outfit.notes}</Text> : null}
            {picked.length < outfit.itemIds.length ? <Text variant="secondary">Some items of this outfit were removed from your wardrobe.</Text> : null}
            {picked.length ? (
              <View style={{ alignItems: 'center' }}>
                <OutfitCollage itemIds={outfit.itemIds} items={items} width={Math.min(width - t.spacing(8), 420)} />
              </View>
            ) : null}
            <Text variant="label">Pieces</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(3) }}>
              {picked.map((item) => (
                <View key={item.id} style={{ width: '47%' }}>
                  <ItemCard item={item} coverUri={item.images[0] ? urls[item.images[0].storagePath] : undefined} onPress={() => router.push({ pathname: '/closet/item/[id]', params: { id: item.id } })} />
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </ListState>
    </Screen>
  )
}
