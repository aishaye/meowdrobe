import { AVAILABILITY, AVAILABILITY_LABELS, type Availability } from '@meowdrobe/db'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { IconButton } from '@/ui/IconButton'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { useLocations } from '@/features/locations/useLocations'
import { ItemForm, emptyItemForm, validateItemForm, type ItemFormValue } from './ItemForm'
import { useUpdateItem } from './useItemActions'
import { useItem } from './useItems'

export function ItemEditScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const { id } = useLocalSearchParams<{ id: string }>()
  const itemQ = useItem(id)
  const { data: locations = [] } = useLocations()
  const update = useUpdateItem()
  const [form, setForm] = useState<ItemFormValue>(emptyItemForm())
  const [availability, setAvailability] = useState<Availability>('available')
  const [error, setError] = useState<string | null>(null)
  const [loadedId, setLoadedId] = useState<string | null>(null)

  useEffect(() => {
    const item = itemQ.data
    if (!item || loadedId === item.id) return
    setForm({ name: item.name, category: item.category, primaryColor: item.primaryColor, locationId: item.locationId, brand: item.brand ?? '', notes: item.notes ?? '' })
    setAvailability(item.availability)
    setLoadedId(item.id)
  }, [itemQ.data, loadedId])

  const save = () => {
    const v = validateItemForm(form)
    if (!v.ok) {
      setError(v.error)
      return
    }
    setError(null)
    update.mutate(
      { id, patch: { ...v.data, availability } },
      { onSuccess: () => { toast.show({ message: 'Saved' }); router.back() }, onError: (e) => setError(describeError(e)) },
    )
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="chevron-back" label="Back" onPress={() => router.back()} />
        <Text variant="title">Edit item</Text>
        <View style={{ width: t.touchTarget }} />
      </View>
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(4) }}>
        <ItemForm value={form} onChange={setForm} locations={locations} error={error} />
        <View style={{ gap: t.spacing(2) }}>
          <Text variant="label">Status</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
            {AVAILABILITY.map((a) => (
              <Chip key={a} label={AVAILABILITY_LABELS[a]} selected={availability === a} onPress={() => setAvailability(a)} />
            ))}
          </View>
        </View>
        <Button label="Save" onPress={save} loading={update.isPending} />
      </View>
    </Screen>
  )
}
