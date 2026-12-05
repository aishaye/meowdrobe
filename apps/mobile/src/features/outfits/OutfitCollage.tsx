import { Image } from 'expo-image'
import { View } from 'react-native'
import type { Item } from '@/data/types'
import { starterIdOf } from '@/lib/item-traits'
import { COLLAGE_ASPECT, collageLayout } from '@/lib/outfit-layout'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from '@/ui/Text'
import { CATEGORY_LABELS } from '@meowdrobe/db'
import { useSignedUrls } from '@/features/closet/useSignedUrls'
import { itemTitle } from '@/features/closet/ItemCard'
import { starterById } from '@/features/starter/catalog'

/** Образ как flat-lay (головной убор → верх → низ → обувь, аксессуары сбоку), а не сетка карточек. */
export function OutfitCollage({ itemIds, items, width }: { itemIds: string[]; items: Item[]; width: number }) {
  const t = useTheme()
  const picked = itemIds.flatMap((id) => items.filter((i) => i.id === id))
  const urls = useSignedUrls(picked.flatMap((i) => (i.images[0] ? [i.images[0].storagePath] : [])))
  const height = Math.round(width * COLLAGE_ASPECT)
  const slots = collageLayout(picked)
  const byId = new Map(picked.map((i) => [i.id, i]))
  return (
    <View
      testID="outfit-collage"
      accessible
      accessibilityLabel={`Outfit: ${picked.map(itemTitle).join(', ')}`}
      style={{ width, height, borderRadius: t.radius.card, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: t.colors.border, overflow: 'hidden' }}
    >
      {slots.map((s) => {
        const item = byId.get(s.itemId)!
        const starter = starterById(starterIdOf(item))
        const cover = item.images[0]
        const uri = cover ? urls[cover.storagePath] : undefined
        const box = { position: 'absolute' as const, left: s.x * width, top: s.y * height, width: s.w * width, height: s.h * height }
        return (
          <View key={s.itemId} testID={`collage-${s.role}`} style={[box, { alignItems: 'center', justifyContent: 'center' }]}>
            {cover && uri ? (
              <Image source={{ uri, cacheKey: cover.storagePath }} contentFit="contain" style={{ width: '100%', height: '100%', borderRadius: 8 }} accessibilityElementsHidden />
            ) : starter && !cover ? (
              <Image source={starter.image} contentFit="contain" style={{ width: '100%', height: '100%' }} accessibilityElementsHidden />
            ) : (
              <View style={{ width: '100%', height: '100%', borderRadius: 8, backgroundColor: '#F4F1F8', alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="label" style={{ fontSize: 9 }}>{CATEGORY_LABELS[item.category]}</Text>
              </View>
            )}
          </View>
        )
      })}
    </View>
  )
}
