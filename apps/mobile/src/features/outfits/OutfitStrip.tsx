import { Image } from 'expo-image'
import { View } from 'react-native'
import type { Item } from '@/data/types'
import { starterIdOf } from '@/lib/item-traits'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from '@/ui/Text'
import { CATEGORY_LABELS } from '@meowdrobe/db'
import { useSignedUrls } from '@/features/closet/useSignedUrls'
import { starterById } from '@/features/starter/catalog'

/** Картинка вещи любого происхождения: фото из Storage или изображение Starter Wardrobe. */
export function ItemThumb({ item, uri, size, radius }: { item: Item; uri?: string; size: number; radius?: number }) {
  const t = useTheme()
  const starter = starterById(starterIdOf(item))
  const cover = item.images[0]
  return (
    <View style={{ width: size, height: size, borderRadius: radius ?? t.radius.card, backgroundColor: '#F4F1F8', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      {cover && uri ? (
        <Image source={{ uri, cacheKey: cover.storagePath }} contentFit="cover" style={{ width: size, height: size }} accessibilityElementsHidden />
      ) : starter && !cover ? (
        <Image source={starter.image} contentFit="contain" style={{ width: size * 0.86, height: size * 0.86 }} accessibilityElementsHidden />
      ) : (
        <Text variant="label" style={{ fontSize: 9 }}>{CATEGORY_LABELS[item.category]}</Text>
      )}
    </View>
  )
}

/** Ряд миниатюр вещей образа в заданном порядке. */
export function OutfitStrip({ itemIds, items, size = 64 }: { itemIds: string[]; items: Item[]; size?: number }) {
  const t = useTheme()
  const picked = itemIds.flatMap((id) => items.filter((i) => i.id === id))
  const urls = useSignedUrls(picked.flatMap((i) => (i.images[0] ? [i.images[0].storagePath] : [])))
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
      {picked.map((i) => (
        <ItemThumb key={i.id} item={i} uri={i.images[0] ? urls[i.images[0].storagePath] : undefined} size={size} />
      ))}
    </View>
  )
}
