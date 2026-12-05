import { CATEGORIES, CATEGORY_LABELS, type Category } from '@meowdrobe/db'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { FlatList, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { EMPTY_FILTER, filterItems, type ClosetFilter } from '@/lib/closet-query'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Chip } from '@/ui/Chip'
import { EmptyState } from '@/ui/EmptyState'
import { Field } from '@/ui/Field'
import { IconButton } from '@/ui/IconButton'
import { ListState, listStatus } from '@/ui/ListState'
import { Text } from '@/ui/Text'
import { LocationSwitcher } from '@/features/locations/LocationSwitcher'
import { SnapshotShelf } from '@/features/snapshots/SnapshotShelf'
import { ItemCard } from './ItemCard'
import { useSignedUrls } from './useSignedUrls'
import { useItems } from './useItems'
import { useLocations } from '@/features/locations/useLocations'
import { MeowdrobeMascot } from '@/features/mascot/MeowdrobeMascot'
import { lineFor } from '@/features/mascot/messages'

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v
}

function isCategory(v: unknown): v is Category {
  return typeof v === 'string' && (CATEGORIES as readonly string[]).includes(v)
}

export function ClosetScreen() {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const params = useLocalSearchParams<{ q?: string; category?: string; location?: string; pick?: string }>()
  const itemsQ = useItems()
  const q = first(params.q)
  const categoryParam = first(params.category)
  const locationParam = first(params.location)
  const pick = first(params.pick) === 'move'
  const [filter, setFilter] = useState<ClosetFilter>({
    ...EMPTY_FILTER,
    query: q ?? '',
    category: isCategory(categoryParam) ? categoryParam : 'all',
    locationId: locationParam ?? 'all',
  })

  // Вкладки остаются смонтированными: новые параметры маршрута должны обновлять фильтр.
  useEffect(() => {
    if (q === undefined && categoryParam === undefined && locationParam === undefined) return
    setFilter({
      ...EMPTY_FILTER,
      query: q ?? '',
      category: isCategory(categoryParam) ? categoryParam : 'all',
      locationId: locationParam ?? 'all',
    })
  }, [q, categoryParam, locationParam])

  // Фильтр по удалённому месту не должен залипать: возвращаем «All places».
  const locationsQ = useLocations()
  useEffect(() => {
    if (!locationsQ.data) return
    const id = filter.locationId
    if (id !== 'all' && id !== 'unplaced' && !locationsQ.data.some((l) => l.id === id)) setFilter((f) => ({ ...f, locationId: 'all' }))
  }, [locationsQ.data, filter.locationId])

  const all = itemsQ.data ?? []
  const visible = useMemo(() => filterItems(all, filter), [all, filter])
  const hasFilter = filter.query.trim() !== '' || filter.category !== 'all' || filter.locationId !== 'all'
  const status = listStatus(itemsQ, all.length)
  const coverPaths = visible.flatMap((i) => (i.images[0] ? [i.images[0].storagePath] : []))
  const urls = useSignedUrls(coverPaths)

  const header = (
    <View style={{ gap: t.spacing(3), paddingBottom: t.spacing(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Text variant="label">Closet</Text>
          <Text variant="display" style={{ marginTop: t.spacing(1) }}>All your clothes</Text>
        </View>
        <View style={{ flexDirection: 'row' }}>
          <IconButton name="refresh-outline" label="Refresh" onPress={() => itemsQ.refetch()} />
          <IconButton name="file-tray-stacked-outline" label="Places" onPress={() => router.push('/closet/locations')} />
        </View>
      </View>
      {pick ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing(2) }}>
          <Text variant="body" style={{ flex: 1 }}>Pick an item to move</Text>
          <Button label="Cancel" variant="ghost" onPress={() => router.setParams({ pick: undefined })} />
        </Card>
      ) : null}
      <Field label="Search" value={filter.query} onChangeText={(query) => setFilter((f) => ({ ...f, query }))} placeholder="Name, brand, tag" autoCapitalize="none" />
      <LocationSwitcher value={filter.locationId} onChange={(locationId) => setFilter((f) => ({ ...f, locationId }))} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(2) }} accessibilityLabel="Categories">
        {CATEGORIES.map((c) => (
          <Chip key={c} label={CATEGORY_LABELS[c]} selected={filter.category === c} onPress={() => setFilter((f) => ({ ...f, category: f.category === c ? 'all' : c }))} />
        ))}
      </ScrollView>
      {filter.locationId !== 'all' && filter.locationId !== 'unplaced' ? <SnapshotShelf locationId={filter.locationId} /> : null}
      {status === 'ready' ? <Text variant="secondary">{`${visible.length} ${visible.length === 1 ? 'item' : 'items'}`}</Text> : null}
    </View>
  )

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.background, paddingTop: insets.top + t.spacing(2) }}>
      <FlatList
        data={status === 'ready' ? visible : []}
        keyExtractor={(i) => i.id}
        numColumns={2}
        columnWrapperStyle={{ gap: t.spacing(3) }}
        contentContainerStyle={{ paddingHorizontal: t.spacing(4), paddingBottom: insets.bottom + t.spacing(20), gap: t.spacing(3) }}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <View testID={`cell-${item.id}`} style={{ flex: 1, maxWidth: '50%' }}>
            <ItemCard
              item={item}
              coverUri={item.images[0] ? urls[item.images[0].storagePath] : undefined}
              onPress={() => {
                if (pick) {
                  router.setParams({ pick: undefined })
                  router.push({ pathname: '/item/move', params: { ids: item.id } })
                } else router.push({ pathname: '/closet/item/[id]', params: { id: item.id } })
              }}
            />
          </View>
        )}
        ListEmptyComponent={
          <ListState
            status={status}
            error={itemsQ.error ? describeError(itemsQ.error) : null}
            onRetry={() => itemsQ.refetch()}
            empty={
              <View testID="empty-wardrobe" style={{ alignItems: 'center', gap: t.spacing(3), paddingVertical: t.spacing(4) }}>
                <MeowdrobeMascot state="organizing" size={150} />
                <Text variant="title" style={{ textAlign: 'center' }}>{lineFor('organizing')}</Text>
                <Button label="Add your clothes" onPress={() => router.push('/intake/choose')} style={{ alignSelf: 'stretch' }} />
                <Button label="Explore Starter Wardrobe" variant="secondary" onPress={() => router.push('/starter-wardrobe')} style={{ alignSelf: 'stretch' }} />
              </View>
            }
          >
            {hasFilter && visible.length === 0 ? (
              <EmptyState title="Nothing matches your search." description="Try another word or clear the filters." action={{ label: 'Clear filters', onPress: () => setFilter(EMPTY_FILTER) }} />
            ) : null}
          </ListState>
        }
      />
      {status === 'ready' ? (
        <View style={{ position: 'absolute', left: t.spacing(4), right: t.spacing(4), bottom: insets.bottom + t.spacing(2) }}>
          <Button label="Add clothes" onPress={() => router.push('/intake/choose')} />
        </View>
      ) : null}
    </View>
  )
}
