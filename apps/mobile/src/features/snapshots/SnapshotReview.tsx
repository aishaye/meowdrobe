import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { Field } from '@/ui/Field'
import { IconButton } from '@/ui/IconButton'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { useIntake } from '@/features/intake/IntakeProvider'
import { useLocations } from '@/features/locations/useLocations'
import { useCreateSnapshot } from './useSnapshots'

export function SnapshotReview() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const intake = useIntake()
  const session = intake.session!
  const image = intake.current()
  const { data: locations = [] } = useLocations()
  const create = useCreateSnapshot()
  const [locationId, setLocationId] = useState<string | null>(session.defaultLocationId)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const inFlight = useRef(false) // state обновляется после рендера, а два нажатия могут прийти до него
  const effectiveLocationId = locations.some((l) => l.id === locationId) ? locationId : (locations[0]?.id ?? null)

  useEffect(() => {
    if (image) void intake.getPrepared(image).catch(() => {})
  }, [image, intake])

  const close = () => {
    create.reset()
    intake.finish()
    // Без истории (deep link, холодный старт) router.back() ничего не делает: уходим в Closet.
    if (router.canGoBack()) router.back()
    else router.replace('/closet')
  }

  const submit = async () => {
    if (inFlight.current || submitting || create.isPending) return
    inFlight.current = true
    const target = effectiveLocationId
    if (!image || !target) {
      inFlight.current = false
      return setError(!image ? 'No photo to save' : 'A snapshot needs a place. Add one first.')
    }
    setError(null)
    setSubmitting(true)
    try {
      const prepared = await intake.getPrepared(image)
      const snap = await create.mutateAsync({ locationId: target, note: note.trim() || null, image: prepared })
      intake.finish()
      toast.show({ message: 'Snapshot saved' })
      router.replace({ pathname: '/closet/snapshot/[id]', params: { id: snap.id } })
    } catch (e) {
      setError(describeError(e))
    } finally {
      setSubmitting(false)
      inFlight.current = false
    }
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="close" label="Close" onPress={close} />
        <Text variant="title">Several items together</Text>
        <View style={{ width: t.touchTarget }} />
      </View>
      {image ? <Image source={{ uri: image.uri }} contentFit="cover" accessibilityLabel="Photo preview" style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: t.radius.card, marginTop: t.spacing(2) }} /> : null}
      <Text variant="secondary" style={{ marginTop: t.spacing(3) }}>Items on this photo aren't searchable until you add them one by one</Text>
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(4) }}>
        <View style={{ gap: t.spacing(2) }}>
          <Text variant="label">Place</Text>
          {locations.length === 0 ? (
            <View style={{ gap: t.spacing(2) }}>
              <Text variant="body">A snapshot needs a place. Add one first.</Text>
              <Button label="Go to Places" variant="secondary" onPress={() => { intake.finish(); router.replace('/closet/locations') }} />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
              {locations.map((l) => (
                <Chip key={l.id} label={l.name} selected={effectiveLocationId === l.id} onPress={() => setLocationId(l.id)} />
              ))}
            </View>
          )}
        </View>
        <Field label="Note" value={note} onChangeText={setNote} placeholder="Top shelf, winter box…" />
        {error ? <Text variant="secondary" style={{ color: t.colors.danger }}>{error}</Text> : null}
        {locations.length > 0 ? <Button label="Save snapshot" onPress={() => void submit()} loading={submitting || create.isPending} /> : null}
      </View>
    </Screen>
  )
}
