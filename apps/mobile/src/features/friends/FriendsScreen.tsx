import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, Share, useWindowDimensions, View } from 'react-native'
import { useRepos } from '@/data/DataProvider'
import { describeError } from '@/lib/errors'
import { CHALLENGES, FOUNDERS, founderById, inviteMessage, pickLine, type Challenge, type Founder } from '@/lib/friends'
import { generateOutfit } from '@/lib/outfit-generator'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { useItems } from '@/features/closet/useItems'
import { MeowdrobeMascot } from '@/features/mascot/MeowdrobeMascot'
import { lineFor } from '@/features/mascot/messages'
import { POSE_SOURCES, resolveMascotState } from '@/features/mascot/states'
import { OutfitCollage } from '@/features/outfits/OutfitCollage'
import { useCreateOutfit, useOutfits } from '@/features/outfits/useOutfits'
import { useWeather } from '@/features/weather/useWeather'
import { useFriends, useUpdateFriends } from './useFriends'

/** Ссылка-приглашение. Пока нет публичной ссылки на приложение, делимся текстом без неё. */
export const INVITE_LINK: string | null = null

function Avatar({ founder, size = 48 }: { founder: Founder; size?: number }) {
  const t = useTheme()
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.border, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <Image source={POSE_SOURCES[founder.avatar].image} contentFit="contain" style={{ width: size * 0.86, height: size * 0.86 }} accessibilityElementsHidden />
    </View>
  )
}

/** Friends: основательницы в друзьях у каждого, «Style me», челленджи и приглашения. */
export function FriendsScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const { width } = useWindowDimensions()
  const { newId } = useRepos()
  const itemsQ = useItems()
  const outfitsQ = useOutfits()
  const weather = useWeather()
  const { state } = useFriends()
  const update = useUpdateFriends()
  const createOutfit = useCreateOutfit()
  const [error, setError] = useState<string | null>(null)
  const [social, setSocial] = useState<string | null>(null)
  const [choosingFor, setChoosingFor] = useState<string | null>(null)
  const [hint, setHint] = useState<Record<string, string>>({})

  const items = itemsQ.data ?? []
  const outfits = outfitsQ.data ?? []
  const fail = (e: unknown) => setError(describeError(e))

  const [styling, setStyling] = useState<string | null>(null)
  const styleMe = async (f: Founder) => {
    if (styling) return
    setError(null)
    setStyling(f.id)
    // Свежие вещи, как в генераторе: кнопку могли нажать до первой загрузки.
    const fresh = await itemsQ.refetch().finally(() => setStyling(null))
    if (fresh.error) return fail(fresh.error)
    const w = weather.today
    const res = generateOutfit({ items: fresh.data ?? [], mode: w ? 'weather' : 'random', tempC: w?.feels ?? null, weather: w?.kind ?? null, silhouette: 'any', avoid: state.styled.filter((s) => s.from === f.id).map((s) => [...s.itemIds].sort().join('+')) })
    if (!res.ok) return setError(res.reason)
    const id = newId()
    const look = { id, from: f.id, itemIds: res.itemIds, note: pickLine(f.styledNotes, id), at: new Date().toISOString() }
    update.mutate((s) => ({ ...s, styled: [look, ...s.styled].slice(0, 10) }), {
      onSuccess: () => setSocial(`${f.name} just styled you.`),
      onError: fail,
    })
  }

  const saveStyled = (lookId: string) => {
    const look = state.styled.find((s) => s.id === lookId)
    if (!look) return
    const f = founderById(look.from)!
    createOutfit.mutate(
      { id: newId(), input: { name: `Styled by ${f.name}`, notes: look.note, itemIds: look.itemIds } },
      {
        onSuccess: (o) => update.mutate((s) => ({ ...s, styled: s.styled.map((x) => (x.id === lookId ? { ...x, savedOutfitId: o.id } : x)) }), { onSuccess: () => toast.show({ message: 'Saved to your outfits.', mascot: 'heart' }), onError: fail }),
        onError: fail,
      },
    )
  }

  const join = (c: Challenge) => update.mutate((s) => ({ ...s, challenges: { ...s.challenges, [c.id]: { status: 'joined', at: new Date().toISOString() } } }), { onSuccess: () => setChoosingFor(c.id), onError: fail })

  const submit = (c: Challenge, outfitId: string) => {
    const o = outfits.find((x) => x.id === outfitId)
    if (!o) return
    const picked = o.itemIds.flatMap((id) => items.filter((i) => i.id === id))
    const problem = c.check(picked)
    if (problem) return setHint((h) => ({ ...h, [c.id]: `${o.name}: ${problem}` }))
    const host = founderById(c.host)!
    update.mutate((s) => ({ ...s, challenges: { ...s.challenges, [c.id]: { status: 'done', outfitId, at: new Date().toISOString() } } }), {
      onSuccess: () => {
        setChoosingFor(null)
        setHint((h) => ({ ...h, [c.id]: '' }))
        setSocial(`${host.name}: ${pickLine(host.cheers, c.id + outfitId)}`)
      },
      onError: fail,
    })
  }

  const invite = async () => {
    try {
      const r = await Share.share({ message: inviteMessage(INVITE_LINK) })
      if (r.action === Share.sharedAction) update.mutate((s) => ({ ...s, invites: s.invites + 1 }))
    } catch (e) {
      fail(e)
    }
  }

  const mascotState = resolveMascotState({ screen: 'friends', error: !!error, socialEvent: !!social })
  const message = error ?? social ?? lineFor(mascotState)
  const done = CHALLENGES.filter((c) => state.challenges[c.id]?.status === 'done').length
  const thumbW = 110
  const styledW = Math.min(width - t.spacing(8), 360) * 0.5

  return (
    <Screen>
      <Text variant="label">Friends</Text>
      <Text variant="display" style={{ marginTop: t.spacing(1) }}>Your people</Text>
      <MeowdrobeMascot state={mascotState} size={64} message={message} style={{ marginTop: t.spacing(3) }} />

      <View style={{ marginTop: t.spacing(4), gap: t.spacing(2) }}>
        {FOUNDERS.map((f) => (
          <Card key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing(3) }} testID={`friend-${f.id}`}>
            <Avatar founder={f} />
            <View style={{ flex: 1 }}>
              <Text variant="title">{f.name}</Text>
              <Text variant="secondary">{`${f.role} of Meowdrobe · replies automatically`}</Text>
            </View>
            <Button label="Style me" variant="ghost" onPress={() => void styleMe(f)} loading={styling === f.id} testID={`style-me-${f.id}`} />
          </Card>
        ))}
        <Card style={{ gap: t.spacing(2) }}>
          <Text variant="body">Meowdrobe is better with friends. Invite yours to swap looks and join challenges.</Text>
          {state.invites ? <Text variant="secondary">{`You've sent ${state.invites} ${state.invites === 1 ? 'invite' : 'invites'}.`}</Text> : null}
          <Button label="Invite a friend" onPress={invite} testID="invite" />
        </Card>
      </View>

      {state.styled.length ? (
        <>
          <Text variant="title" style={{ marginTop: t.spacing(5) }}>Styled for you</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(3), marginTop: t.spacing(2) }}>
            {state.styled.map((s) => {
              const f = founderById(s.from)!
              return (
                <Card key={s.id} style={{ width: styledW + t.spacing(6), gap: t.spacing(2) }} testID="styled-look">
                  <Text variant="label">{`From ${f.name}`}</Text>
                  <OutfitCollage itemIds={s.itemIds} items={items} width={styledW} />
                  <Text variant="secondary">{s.note}</Text>
                  <Button label={s.savedOutfitId ? 'Saved' : 'Save outfit'} variant="ghost" disabled={!!s.savedOutfitId} loading={createOutfit.isPending} onPress={() => saveStyled(s.id)} testID="save-styled" />
                </Card>
              )
            })}
          </ScrollView>
        </>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: t.spacing(5) }}>
        <Text variant="title">Challenges</Text>
        <Text variant="secondary" testID="challenges-done">{`${done} of ${CHALLENGES.length} done`}</Text>
      </View>
      <View style={{ marginTop: t.spacing(2), gap: t.spacing(3) }}>
        {CHALLENGES.map((c) => {
          const host = founderById(c.host)!
          const entry = state.challenges[c.id]
          const doneOutfit = entry?.status === 'done' ? outfits.find((o) => o.id === entry.outfitId) : null
          return (
            <Card key={c.id} style={{ gap: t.spacing(2) }} testID={`challenge-${c.id}`}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing(2) }}>
                <Avatar founder={host} size={28} />
                <Text variant="secondary">{`${host.name} challenged you`}</Text>
              </View>
              <Text variant="title">{c.title}</Text>
              <Text variant="body">{c.rule}</Text>
              {entry?.status === 'done' ? (
                <View style={{ gap: t.spacing(2) }}>
                  <Text variant="label" style={{ color: t.colors.primary }}>Done</Text>
                  {doneOutfit ? <OutfitCollage itemIds={doneOutfit.itemIds} items={items} width={thumbW} /> : null}
                  <Text variant="secondary">{`${host.name}: ${pickLine(host.cheers, c.id + (entry.outfitId ?? ''))}`}</Text>
                </View>
              ) : !entry ? (
                <Button label="Join challenge" onPress={() => join(c)} testID={`join-${c.id}`} />
              ) : choosingFor === c.id ? (
                <View style={{ gap: t.spacing(2) }}>
                  <Text variant="label">Pick one of your outfits</Text>
                  {outfits.length ? (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(2) }}>
                      {outfits.map((o) => (
                        <Pressable key={o.id} accessibilityRole="button" accessibilityLabel={`Submit ${o.name}`} onPress={() => submit(c, o.id)} testID={`submit-${c.id}-${o.id}`} style={{ gap: t.spacing(1), width: thumbW }}>
                          <OutfitCollage itemIds={o.itemIds} items={items} width={thumbW} />
                          <Text variant="secondary" numberOfLines={1}>{o.name}</Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  ) : (
                    <Text variant="secondary">No saved outfits yet.</Text>
                  )}
                  {hint[c.id] ? <Text variant="body" testID={`hint-${c.id}`}>{hint[c.id]}</Text> : null}
                  <Button label="Make a look in Style" variant="ghost" onPress={() => router.push('/style')} />
                </View>
              ) : (
                <Button label="Submit a look" onPress={() => setChoosingFor(c.id)} testID={`open-${c.id}`} />
              )}
            </Card>
          )
        })}
      </View>
    </Screen>
  )
}
