import { LOCATION_KINDS, LOCATION_KIND_LABELS, locationNameSchema, type LocationKind } from '@meowdrobe/db'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { View } from 'react-native'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import type { Location } from '@/data/types'
import { countByLocation } from '@/lib/closet-query'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Chip } from '@/ui/Chip'
import { EmptyState } from '@/ui/EmptyState'
import { Field } from '@/ui/Field'
import { IconButton } from '@/ui/IconButton'
import { ListState, listStatus } from '@/ui/ListState'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { confirm } from '@/ui/confirm'
import { useCreateLocation, useLocations, useProfile, useRemoveLocation, useRenameLocation, useSetCurrentLocation } from './useLocations'

export function LocationsScreen() {
  const t = useTheme()
  const toast = useToast()
  const { items } = useRepos()
  const locationsQ = useLocations()
  const profileQ = useProfile()
  const itemsQ = useQuery({ queryKey: qk.items, queryFn: () => items.list() })
  const counts = countByLocation(itemsQ.data ?? [])
  const create = useCreateLocation()
  const setCurrent = useSetCurrentLocation()

  const [name, setName] = useState('')
  const [kind, setKind] = useState<LocationKind>('wardrobe')
  const [formError, setFormError] = useState<string | null>(null)

  const submit = () => {
    const parsed = locationNameSchema.safeParse(name)
    if (!parsed.success) {
      setFormError('Give the place a name (up to 60 characters)')
      return
    }
    setFormError(null)
    create.mutate(
      { name: parsed.data, kind },
      {
        onSuccess: () => {
          setName('')
          setKind('wardrobe')
          toast.show({ message: 'Place added' })
        },
        onError: (e) => setFormError(describeError(e)),
      },
    )
  }

  const list = locationsQ.data ?? []
  return (
    <Screen>
      <Text variant="label">Closet</Text>
      <Text variant="display" style={{ marginTop: t.spacing(1) }}>Places</Text>
      <Text variant="secondary" style={{ marginTop: t.spacing(2) }}>Wardrobes, suitcases, rooms. Each item lives in one place.</Text>

      <Card style={{ marginTop: t.spacing(6), gap: t.spacing(3) }}>
        <Field label="Name" value={name} onChangeText={setName} placeholder="Berlin apartment" error={formError} returnKeyType="done" onSubmitEditing={submit} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
          {LOCATION_KINDS.map((k) => (
            <Chip key={k} label={LOCATION_KIND_LABELS[k]} selected={kind === k} onPress={() => setKind(k)} />
          ))}
        </View>
        <Button label="Add place" onPress={submit} loading={create.isPending} />
      </Card>

      <View style={{ marginTop: t.spacing(6), gap: t.spacing(3) }}>
        <ListState
          status={listStatus(locationsQ, list.length)}
          error={locationsQ.error ? describeError(locationsQ.error) : null}
          onRetry={() => locationsQ.refetch()}
          empty={<EmptyState title="No places yet." description="Add the place where most of your clothes live. You can add a suitcase later." />}
        >
          {list.map((loc) => (
            <LocationRow
              key={loc.id}
              location={loc}
              count={counts.byLocation[loc.id] ?? 0}
              isCurrent={profileQ.data?.currentLocationId === loc.id}
              others={list.filter((l) => l.id !== loc.id)}
              onSetCurrent={() => setCurrent.mutate(loc.id, { onError: (e) => toast.show({ message: describeError(e) }) })}
            />
          ))}
        </ListState>
      </View>
    </Screen>
  )
}

function LocationRow({ location, count, isCurrent, others, onSetCurrent }: { location: Location; count: number; isCurrent: boolean; others: Location[]; onSetCurrent: () => void }) {
  const t = useTheme()
  const toast = useToast()
  const rename = useRenameLocation()
  const remove = useRemoveLocation()
  const [mode, setMode] = useState<'view' | 'rename' | 'delete'>('view')
  const [draft, setDraft] = useState(location.name)
  const [target, setTarget] = useState<string | null>(others[0]?.id ?? null)
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const effectiveTarget = others.some((o) => o.id === target) ? target : (others[0]?.id ?? null)
  const busy = confirming || remove.isPending

  const saveName = () => {
    const parsed = locationNameSchema.safeParse(draft)
    if (!parsed.success) {
      setError('Give the place a name (up to 60 characters)')
      return
    }
    rename.mutate({ id: location.id, name: parsed.data }, { onSuccess: () => { setMode('view'); setError(null) }, onError: (e) => setError(describeError(e)) })
  }

  const startDelete = () => {
    if (busy) return
    if (count === 0) {
      void confirmAndDelete(null)
      return
    }
    setMode('delete')
  }

  const confirmAndDelete = async (moveTo: string | null) => {
    if (busy) return
    setConfirming(true)
    const ok = await confirm({ title: `Delete ${location.name}?`, message: count > 0 ? `${count} ${count === 1 ? 'item moves' : 'items move'} to ${moveTo ? (others.find((o) => o.id === moveTo)?.name ?? 'no place') : 'no place'}. Snapshots of this place are deleted.` : 'This cannot be undone.', confirmLabel: 'Delete', destructive: true }).finally(() => setConfirming(false))
    if (!ok) return
    remove.mutate({ id: location.id, moveItemsTo: moveTo }, { onSuccess: () => toast.show({ message: 'Place deleted' }), onError: (e) => toast.show({ message: describeError(e) }) })
  }

  return (
    <Card style={{ gap: t.spacing(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing(2) }}>
        <View style={{ flex: 1 }}>
          <Text variant="title">{location.name}</Text>
          <Text variant="secondary">{`${LOCATION_KIND_LABELS[location.kind]} · ${count} ${count === 1 ? 'item' : 'items'}`}</Text>
        </View>
        {isCurrent ? <Text variant="label">Current</Text> : <IconButton name="location-outline" label={`Set ${location.name} as current`} onPress={onSetCurrent} />}
        <IconButton name="pencil-outline" label={`Rename ${location.name}`} onPress={() => { if (mode !== 'rename') setDraft(location.name); setMode(mode === 'rename' ? 'view' : 'rename') }} />
        <IconButton name="trash-outline" label={`Delete ${location.name}`} onPress={startDelete} disabled={busy} />
      </View>
      {mode === 'rename' ? (
        <View style={{ gap: t.spacing(2) }}>
          <Field label="New name" value={draft} onChangeText={setDraft} error={error} autoFocus returnKeyType="done" onSubmitEditing={saveName} />
          <View style={{ flexDirection: 'row', gap: t.spacing(2) }}>
            <Button label="Save" onPress={saveName} loading={rename.isPending} style={{ flex: 1 }} />
            <Button label="Cancel" variant="ghost" onPress={() => { setMode('view'); setDraft(location.name); setError(null) }} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}
      {mode === 'delete' ? (
        <View style={{ gap: t.spacing(2) }}>
          <Text variant="body">{`Move ${count} ${count === 1 ? 'item' : 'items'} to`}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
            {others.map((o) => (
              <Chip key={o.id} label={o.name} selected={effectiveTarget === o.id} onPress={() => setTarget(o.id)} />
            ))}
            <Chip label="No place" selected={effectiveTarget === null} onPress={() => setTarget(null)} />
          </View>
          <View style={{ flexDirection: 'row', gap: t.spacing(2) }}>
            <Button label="Delete place" onPress={() => void confirmAndDelete(effectiveTarget)} loading={remove.isPending} style={{ flex: 1 }} />
            <Button label="Cancel" variant="ghost" onPress={() => setMode('view')} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}
    </Card>
  )
}
