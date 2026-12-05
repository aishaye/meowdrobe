import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import type { Outfit } from '@/data/types'
import { describeError } from '@/lib/errors'
import { validateOutfit, type OutfitFormValue } from '@/lib/outfit-validation'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Field } from '@/ui/Field'
import { IconButton } from '@/ui/IconButton'
import { ListState, listStatus } from '@/ui/ListState'
import { EmptyState } from '@/ui/EmptyState'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { useItems } from '@/features/closet/useItems'
import { OutfitPicker } from './OutfitPicker'
import { useCreateOutfit, useUpdateOutfit } from './useOutfits'

const PERMISSION_CODE = '42501'

/** Сборка нового аутфита или редактирование существующего (`existing`). Показывает только доступные вещи. */
export function OutfitBuilderScreen({ existing }: { existing?: Outfit }) {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const qc = useQueryClient()
  const itemsQ = useItems()
  const create = useCreateOutfit()
  const { newId } = useRepos()
  // Один id на сборку: повторное «Save outfit» после сбоя обновляет тот же аутфит, а не создаёт второй.
  const [draftId] = useState(newId)
  const update = useUpdateOutfit()
  const [form, setForm] = useState<OutfitFormValue>({ name: existing?.name ?? '', notes: existing?.notes ?? '', itemIds: existing?.itemIds ?? [] })
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const available = (itemsQ.data ?? []).filter((i) => i.availability === 'available')
  const pending = create.isPending || update.isPending

  useEffect(() => {
    if (existing) setForm({ name: existing.name, notes: existing.notes ?? '', itemIds: existing.itemIds })
  }, [existing])

  const toggle = (id: string) => setForm((f) => ({ ...f, itemIds: f.itemIds.includes(id) ? f.itemIds.filter((x) => x !== id) : [...f.itemIds, id] }))

  const onError = (e: unknown) => {
    const code = (e as { code?: string })?.code
    if (code === PERMISSION_CODE || code === '23503') {
      setError("Some items are no longer in your wardrobe. Pick them again")
      void itemsQ.refetch()
      void qc.invalidateQueries({ queryKey: qk.outfits })
      return
    }
    setError(describeError(e))
  }

  // Перед сохранением перечитываем вещи: архивированная вещь всё ещё существует в БД, поэтому БД её не отвергнет.
  const save = async () => {
    if (checking || pending) return
    setChecking(true)
    const fresh = await itemsQ.refetch()
    setChecking(false)
    const v = validateOutfit(form, (fresh.data ?? itemsQ.data ?? []).map((i) => i.id))
    if (!v.ok) return setError(v.error)
    setError(null)
    if (existing) {
      update.mutate({ id: existing.id, input: v.data }, { onSuccess: () => { toast.show({ message: 'Outfit saved' }); router.replace({ pathname: '/plan/outfit/[id]', params: { id: existing.id } }) }, onError })
    } else {
      create.mutate({ id: draftId, input: v.data }, { onSuccess: (o) => { toast.show({ message: 'Outfit saved' }); router.replace({ pathname: '/plan/outfit/[id]', params: { id: o.id } }) }, onError })
    }
  }

  // Вещи, которые пропали из списка после refetch, выкидываем из выбора.
  useEffect(() => {
    if (!itemsQ.data) return
    const ids = new Set(itemsQ.data.map((i) => i.id))
    setForm((f) => (f.itemIds.every((id) => ids.has(id)) ? f : { ...f, itemIds: f.itemIds.filter((id) => ids.has(id)) }))
  }, [itemsQ.data])

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/plan/outfits'))} />
        <Text variant="title">{existing ? 'Edit outfit' : 'New outfit'}</Text>
        <View style={{ width: t.touchTarget }} />
      </View>
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(4) }}>
        <Field label="Name" value={form.name} onChangeText={(name) => setForm((f) => ({ ...f, name }))} placeholder="Optional, e.g. Monday office" />
        <Field label="Notes" value={form.notes} onChangeText={(notes) => setForm((f) => ({ ...f, notes }))} placeholder="Optional" multiline />
        <Text variant="label">{`${form.itemIds.length} ${form.itemIds.length === 1 ? 'item' : 'items'} picked`}</Text>
        {error ? <Text variant="secondary" style={{ color: t.colors.danger }}>{error}</Text> : null}
        <ListState
          status={listStatus(itemsQ, available.length)}
          error={itemsQ.error ? describeError(itemsQ.error) : null}
          onRetry={() => itemsQ.refetch()}
          empty={<EmptyState title="No available items." description="Add clothes or mark packed items as available to build outfits." />}
        >
          <OutfitPicker items={available} selected={form.itemIds} onToggle={toggle} />
        </ListState>
        <Button label="Save outfit" onPress={() => void save()} loading={pending || checking} />
      </View>
    </Screen>
  )
}
