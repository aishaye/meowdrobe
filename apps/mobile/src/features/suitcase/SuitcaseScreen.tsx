import { useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { describeError } from '@/lib/errors'
import { ACTIVITIES, packingAdvice, type Trip } from '@/lib/packing'
import { parseCity, type City } from '@/lib/weather'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Chip } from '@/ui/Chip'
import { IconButton } from '@/ui/IconButton'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { useQueryClient, useMutation } from '@tanstack/react-query'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import { useItems } from '@/features/closet/useItems'
import { useCreateLocation, useLocations, useProfile } from '@/features/locations/useLocations'
import { MeowdrobeMascot } from '@/features/mascot/MeowdrobeMascot'
import { lineFor } from '@/features/mascot/messages'
import { resolveMascotState } from '@/features/mascot/states'
import { OutfitPicker } from '@/features/outfits/OutfitPicker'
import { OutfitStrip } from '@/features/outfits/OutfitStrip'
import { isoDate, useForecast } from '@/features/weather/useWeather'
import { parsePlan, PLAN_PREF } from '@/features/plan/useWeekPlan'
import { rangeLabel, shortDate, tripDates } from '@/lib/trip-plan'
import { TripOutfits } from './TripOutfits'
import { CitySearch } from '@/features/weather/CitySearch'

const TRIP_PREF = 'trip'

type SavedTrip = Trip & { city: City | null; startDate: string | null }

function parseTrip(v: unknown): SavedTrip | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  if (typeof o.suitcaseId !== 'string' || typeof o.days !== 'number') return null
  return { suitcaseId: o.suitcaseId, days: o.days, activities: Array.isArray(o.activities) ? o.activities.filter((a): a is string => typeof a === 'string') : [], city: parseCity(o.city), startDate: typeof o.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.startDate) ? o.startDate : null }
}

/** Ближайшие 60 дней для выбора даты начала поездки. */
function upcomingDates(): string[] {
  return tripDates(isoDate(new Date()), 60)
}

/** Suitcase Mode: чемодан — это место вида «suitcase»; поездка (дни, город, занятия) хранится в preferences. */
export function SuitcaseScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const qc = useQueryClient()
  const { items: itemsRepo, profile } = useRepos()
  const locationsQ = useLocations()
  const itemsQ = useItems()
  const profileQ = useProfile()
  const createLoc = useCreateLocation()
  const suitcases = (locationsQ.data ?? []).filter((l) => l.kind === 'suitcase')
  const saved = parseTrip(profileQ.data?.preferences?.[TRIP_PREF])
  const suitcase = suitcases.find((s) => s.id === saved?.suitcaseId) ?? suitcases[0] ?? null
  const today = isoDate(new Date())
  // Прошедшая дата начала не имеет смысла для сборов: сдвигаем на сегодня.
  const startDate = saved?.startDate && saved.startDate >= today ? saved.startDate : today
  const trip = { days: saved?.days ?? 4, activities: saved?.activities ?? [], city: saved?.city ?? null, startDate }
  const dates = tripDates(trip.startDate, trip.days)
  const [pickingDate, setPickingDate] = useState(false)
  const forecastQ = useForecast(trip.city)
  const [packing, setPacking] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  const saveTrip = useMutation({
    mutationFn: (patch: Partial<{ days: number; activities: string[]; city: City | null; suitcaseId: string; startDate: string }>) =>
      profile.updatePreferences({ [TRIP_PREF]: { suitcaseId: suitcase?.id ?? patch.suitcaseId, days: trip.days, activities: trip.activities, city: trip.city, startDate: trip.startDate, ...patch } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.profile }),
    onError: (e) => setError(describeError(e)),
  })
  const move = useMutation({
    mutationFn: (v: { ids: string[]; to: string | null }) => itemsRepo.move(v.ids, v.to),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.items }),
    onError: (e) => setError(describeError(e)),
  })

  const all = itemsQ.data ?? []
  const packed = suitcase ? all.filter((i) => i.locationId === suitcase.id) : []
  const notPacked = suitcase ? all.filter((i) => i.locationId !== suitcase.id && i.availability === 'available') : []
  // Прогноз только на даты поездки (Open-Meteo даёт 14 дней вперёд).
  const days = (forecastQ.data ?? []).filter((d) => dates.includes(d.date))
  const minTemp = days.length ? Math.min(...days.map((d) => d.tMin)) : null
  const maxTemp = days.length ? Math.max(...days.map((d) => d.tMax)) : null
  const advice = useMemo(() => (suitcase ? packingAdvice({ days: trip.days, packed, minTemp, maxTemp, activities: trip.activities }) : []), [suitcase, trip.days, packed, minTemp, maxTemp, trip.activities])

  const state = resolveMascotState({ screen: 'suitcase', error: !!error })
  const message = error ?? advice[0] ?? (suitcase && packed.length ? `${packed.length} ${packed.length === 1 ? 'piece' : 'pieces'} packed. Looking good.` : lineFor(state))

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/plan'))} />
        <Text variant="label">Suitcase mode</Text>
        <View style={{ width: t.touchTarget }} />
      </View>
      <Text variant="display">Pack for a trip</Text>
      <MeowdrobeMascot state={state} size={72} message={message} style={{ marginTop: t.spacing(3) }} />

      {!suitcase ? (
        <Card style={{ marginTop: t.spacing(4), gap: t.spacing(2) }}>
          <Text variant="body">A suitcase is a place in your closet. Items you pack move into it.</Text>
          <Button label="Create a suitcase" loading={createLoc.isPending} onPress={() => createLoc.mutate({ name: 'Suitcase', kind: 'suitcase' }, { onSuccess: (l) => saveTrip.mutate({ suitcaseId: l.id }), onError: (e) => setError(describeError(e)) })} />
        </Card>
      ) : (
        <>
          {suitcases.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(2), marginTop: t.spacing(4) }}>
              {suitcases.map((s) => (
                <Chip key={s.id} label={s.name} selected={s.id === suitcase.id} onPress={() => saveTrip.mutate({ suitcaseId: s.id })} />
              ))}
            </ScrollView>
          ) : null}

          <Card style={{ marginTop: t.spacing(4), gap: t.spacing(3) }}>
            <Text variant="label">Trip</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text variant="body">{`Leaving ${trip.startDate === today ? 'today' : shortDate(trip.startDate)}`}</Text>
                <Text variant="secondary">{rangeLabel(dates)}</Text>
              </View>
              <Button label={pickingDate ? 'Done' : 'Change date'} variant="ghost" onPress={() => setPickingDate((v) => !v)} testID="trip-change-date" />
            </View>
            {pickingDate ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(2) }}>
                {upcomingDates().map((d) => (
                  <Chip key={d} label={d === today ? 'Today' : shortDate(d)} selected={d === trip.startDate} onPress={() => saveTrip.mutate({ startDate: d })} testID={`trip-start-${d}`} />
                ))}
              </ScrollView>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text variant="body">{`${trip.days} ${trip.days === 1 ? 'day' : 'days'}`}</Text>
              <View style={{ flexDirection: 'row' }}>
                <IconButton name="remove" label="Fewer days" disabled={trip.days <= 1} onPress={() => saveTrip.mutate({ days: trip.days - 1 })} />
                <IconButton name="add" label="More days" disabled={trip.days >= 30} onPress={() => saveTrip.mutate({ days: trip.days + 1 })} />
              </View>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
              {ACTIVITIES.map((a) => (
                <Chip key={a.value} label={a.label} selected={trip.activities.includes(a.value)} onPress={() => saveTrip.mutate({ activities: trip.activities.includes(a.value) ? trip.activities.filter((x) => x !== a.value) : [...trip.activities, a.value] })} />
              ))}
            </View>
            {trip.city ? (
              <View style={{ gap: t.spacing(1) }}>
                <Text variant="body">{`Destination: ${trip.city.name}${trip.city.country ? `, ${trip.city.country}` : ''}`}</Text>
                <Text variant="secondary">{forecastQ.isPending ? 'Checking the forecast…' : forecastQ.isError ? 'Forecast unavailable right now.' : minTemp !== null ? `${days.length === dates.length ? 'Your dates' : `${days.length} of ${dates.length} days`}: ${minTemp}° to ${maxTemp}°` : 'Too far ahead for a forecast. Looks will be picked without weather.'}</Text>
                <Button label="Change destination" variant="ghost" onPress={() => saveTrip.mutate({ city: null })} />
              </View>
            ) : (
              <CitySearch label="Destination (optional, for the forecast)" onPick={(city) => saveTrip.mutate({ city })} />
            )}
          </Card>

          {advice.length > 1 ? (
            <View style={{ marginTop: t.spacing(3), gap: t.spacing(1) }}>
              {advice.slice(1).map((a) => (
                <Text key={a} variant="secondary">{`• ${a}`}</Text>
              ))}
            </View>
          ) : null}

          <Text variant="title" style={{ marginTop: t.spacing(5) }}>{`In ${suitcase.name} (${packed.length})`}</Text>
          {packed.length ? (
            <View style={{ marginTop: t.spacing(2), gap: t.spacing(2) }}>
              <OutfitStrip itemIds={packed.map((i) => i.id)} items={all} size={64} />
              <Button label="Unpack everything" variant="ghost" onPress={() => move.mutate({ ids: packed.map((i) => i.id), to: null })} loading={move.isPending} />
            </View>
          ) : (
            <Text variant="secondary" style={{ marginTop: t.spacing(1) }}>Nothing packed yet.</Text>
          )}

          {packing ? (
            <View style={{ marginTop: t.spacing(4), gap: t.spacing(3) }}>
              <Text variant="label">Pick what goes in</Text>
              <OutfitPicker items={notPacked} selected={picked} onToggle={(id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))} />
              <Button
                label={picked.length ? `Pack ${picked.length} ${picked.length === 1 ? 'piece' : 'pieces'}` : 'Select pieces to pack'}
                disabled={!picked.length}
                loading={move.isPending}
                onPress={() => move.mutate({ ids: picked, to: suitcase.id }, { onSuccess: () => { setPacking(false); setPicked([]); toast.show({ message: 'Packed.', mascot: 'backpack' }) } })}
              />
              <Button label="Cancel" variant="ghost" onPress={() => { setPacking(false); setPicked([]) }} />
            </View>
          ) : (
            <Button label="Pack items" onPress={() => setPacking(true)} disabled={notPacked.length === 0} style={{ marginTop: t.spacing(4) }} />
          )}

          {packed.length && !packing ? (
            <TripOutfits packed={packed} allItems={all} dates={dates} forecast={days} planned={parsePlan(profileQ.data?.preferences?.[PLAN_PREF])} onError={setError} />
          ) : null}
        </>
      )}
    </Screen>
  )
}
