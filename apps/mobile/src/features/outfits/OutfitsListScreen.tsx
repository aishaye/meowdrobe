import { useRouter } from 'expo-router'
import { Pressable, View } from 'react-native'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { EmptyState } from '@/ui/EmptyState'
import { IconButton } from '@/ui/IconButton'
import { ListState, listStatus } from '@/ui/ListState'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useItems } from '@/features/closet/useItems'
import { useOutfits } from './useOutfits'

export function OutfitsListScreen() {
  const t = useTheme()
  const router = useRouter()
  const outfitsQ = useOutfits()
  const { data: items = [] } = useItems()
  const list = outfitsQ.data ?? []
  const titleOf = (name: string, count: number) => name.trim() || `${count} ${count === 1 ? 'item' : 'items'}`
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Text variant="label">Plan</Text>
          <Text variant="display" style={{ marginTop: t.spacing(1) }}>Saved outfits</Text>
        </View>
        <IconButton name="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/plan'))} />
      </View>
      <View style={{ marginTop: t.spacing(6), gap: t.spacing(3) }}>
        <ListState
          status={listStatus(outfitsQ, list.length)}
          error={outfitsQ.error ? describeError(outfitsQ.error) : null}
          onRetry={() => outfitsQ.refetch()}
          empty={<EmptyState title="No outfits yet." description="Put a few items together and save them for a day." action={{ label: 'Build an outfit', onPress: () => router.push('/plan/outfit/new') }} />}
        >
          {list.map((o) => {
            const present = o.itemIds.filter((id) => items.some((i) => i.id === id)).length
            return (
              <Pressable key={o.id} accessibilityRole="button" accessibilityLabel={titleOf(o.name, present)} onPress={() => router.push({ pathname: '/plan/outfit/[id]', params: { id: o.id } })}>
                <Card style={{ gap: t.spacing(1) }}>
                  <Text variant="title">{titleOf(o.name, present)}</Text>
                  <Text variant="secondary">{`${present} ${present === 1 ? 'item' : 'items'}${o.notes ? ` · ${o.notes}` : ''}`}</Text>
                </Card>
              </Pressable>
            )
          })}
          <Button label="Build an outfit" onPress={() => router.push('/plan/outfit/new')} style={{ marginTop: t.spacing(2) }} />
        </ListState>
      </View>
    </Screen>
  )
}
