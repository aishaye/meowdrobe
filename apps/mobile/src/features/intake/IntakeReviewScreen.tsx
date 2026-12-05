import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import type { PreparedImage } from '@/data/types'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { IconButton } from '@/ui/IconButton'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { confirm } from '@/ui/confirm'
import { ItemForm, emptyItemForm, validateItemForm, type ItemFormValue } from '@/features/closet/ItemForm'
import { useLocations } from '@/features/locations/useLocations'
import { useIntake } from './IntakeProvider'
import { SnapshotReview } from '@/features/snapshots/SnapshotReview'
import { useSaveItem } from './useSaveItem'
import { MeowdrobeMascot } from '@/features/mascot/MeowdrobeMascot'
import { ITEM_ADDED, PHOTO_FAILED, PHOTO_PROCESSING } from '@/features/mascot/messages'
import { resolveMascotState } from '@/features/mascot/states'

export function IntakeReviewScreen() {
  const intake = useIntake()
  if (!intake.session) return <NothingToAdd />
  if (intake.session.mode === 'snapshot') return <SnapshotReview />
  return <ItemReview key={intake.session.index} />
}

/** Без истории (deep link, холодный старт) router.back() ничего не делает: уходим в Closet. */
function useGoBack() {
  const router = useRouter()
  return () => (router.canGoBack() ? router.back() : router.replace('/closet'))
}

function NothingToAdd() {
  const goBack = useGoBack()
  return (
    <Screen>
      <EmptyState title="Nothing to add right now." description="Pick a photo or start from the Add clothes button." action={{ label: 'Back', onPress: goBack }} />
    </Screen>
  )
}

function ItemReview() {
  const t = useTheme()
  const goBack = useGoBack()
  const toast = useToast()
  const intake = useIntake()
  const session = intake.session!
  const image = intake.current()
  const next = session.images[session.index + 1] ?? null
  const { data: locations = [] } = useLocations()
  const save = useSaveItem()
  const [form, setForm] = useState<ItemFormValue>(emptyItemForm(session.defaultLocationId))
  const [error, setError] = useState<string | null>(null)
  const isBatch = session.mode === 'batch'
  const total = session.images.length
  const remaining = total - session.index

  useEffect(() => {
    if (image) void intake.getPrepared(image).catch(() => {})
    if (next) void intake.getPrepared(next).catch(() => {})
  }, [image, next, intake])

  const closeAll = (message: string, added = true) => {
    intake.finish()
    toast.show({ message, ...(added ? { mascot: 'happy' as const } : {}) })
    goBack()
  }

  const onSaved = () => {
    if (!isBatch) return closeAll(ITEM_ADDED)
    if (session.index + 1 >= total) return closeAll(`${session.saved + 1} ${session.saved + 1 === 1 ? 'item' : 'items'} added`)
    intake.advance()
  }

  const submit = async () => {
    const v = validateItemForm(form)
    if (!v.ok) return setError(v.error)
    setError(null)
    let prepared: PreparedImage | null = null
    try {
      prepared = image ? await intake.getPrepared(image) : null
    } catch (e) {
      return setError(describeError(e))
    }
    save.mutate({ form: v.data, source: session.source, sourceSnapshotId: session.sourceSnapshotId, image: prepared }, { onSuccess: onSaved, onError: (e) => setError(describeError(e)) })
  }

  const skip = () => {
    if (save.hasProgress()) void save.discardProgress()
    else save.resetProgress()
    if (session.index + 1 >= total) return closeAll(session.saved > 0 ? `${session.saved} ${session.saved === 1 ? 'item' : 'items'} added` : 'Nothing added', session.saved > 0)
    intake.skip()
  }

  const close = async () => {
    if (isBatch && remaining > 0) {
      const ok = await confirm({ title: `Discard ${remaining} remaining ${remaining === 1 ? 'photo' : 'photos'}?`, message: session.saved > 0 ? `${session.saved} saved ${session.saved === 1 ? 'item stays' : 'items stay'} in your wardrobe.` : undefined, confirmLabel: 'Discard', destructive: true })
      if (!ok) return
    }
    if (save.hasProgress()) void save.discardProgress()
    intake.finish()
    goBack()
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="close" label="Close" onPress={() => void close()} disabled={save.isPending} />
        {isBatch ? <Text variant="label">{`${session.index + 1} of ${total}`}</Text> : null}
        <View style={{ width: t.touchTarget }} />
      </View>
      {image ? (
        <Image source={{ uri: image.uri }} contentFit="cover" accessibilityLabel="Photo preview" style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: t.radius.card, marginTop: t.spacing(2) }} />
      ) : (
        <View style={{ width: '100%', height: 120, borderRadius: t.radius.card, backgroundColor: t.colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginTop: t.spacing(2) }}>
          <Text variant="secondary">No photo</Text>
        </View>
      )}
      {save.isPending || (save.isError && error) ? (
        <MeowdrobeMascot
          state={resolveMascotState({ screen: 'intake', processing: save.isPending ? 'photo' : null, error: !save.isPending && save.isError })}
          context={{ processing: save.isPending ? 'photo' : null }}
          size={56}
          message={save.isPending ? PHOTO_PROCESSING : `${PHOTO_FAILED} ${error ?? ''}`.trim()}
          style={{ marginTop: t.spacing(3) }}
        />
      ) : null}
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(4) }}>
        <ItemForm value={form} onChange={setForm} locations={locations} error={error} />
        <Button label={save.isError && save.hasProgress() ? 'Retry' : 'Save'} onPress={() => void submit()} loading={save.isPending} />
        {isBatch ? <Button label="Skip this photo" variant="ghost" onPress={skip} disabled={save.isPending} /> : null}
      </View>
    </Screen>
  )
}
