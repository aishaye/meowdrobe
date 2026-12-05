import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import Suitcase from '@app/suitcase'
import Plan from '@app/(tabs)/plan/index'
import { renderApp } from '@/test/renderApp'
import { makeItem, makeLocation } from '@/test/fixtures'
import { starterById, starterToNewItem } from '@/features/starter/catalog'
import { isoDate } from '@/features/weather/useWeather'
import { planTrip, rangeLabel, shortDate, tripDates } from '@/lib/trip-plan'
import type { Item } from '@/data/types'

function starter(id: string, over: Partial<Item> = {}): Item {
  const n = starterToNewItem(starterById(id)!, null)
  return makeItem({ id, name: n.name, category: n.category, subcategory: n.subcategory ?? null, primaryColor: n.primaryColor, tags: n.tags ?? [], seasons: n.seasons ?? [], source: 'manual', ...over })
}

const routes = { suitcase: Suitcase, '(tabs)/plan/index': Plan }

test('trip dates and labels', () => {
  expect(tripDates('2026-12-30', 4)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
  expect(rangeLabel(tripDates('2026-12-04', 4))).toBe('4–7 Dec')
  expect(rangeLabel(tripDates('2026-12-30', 4))).toBe('30 Dec – 2 Jan')
  expect(shortDate('2026-12-04')).toBe('Fri 4 Dec')
})

test('planTrip uses only packed pieces, follows the forecast per day and avoids repeats', () => {
  const packed = ['white-tee', 'black-tee', 'blue-jeans', 'black-jeans', 'white-sneakers'].map((id) => starter(id))
  let seed = 1
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const days = planTrip({ packed, dates: tripDates('2026-12-04', 3), forecast: [{ date: '2026-12-04', tMax: 22, tMin: 15, code: 0, feels: 20, kind: 'sunny', label: 'Clear' }], rng })
  expect(days.every((d) => d.result.ok)).toBe(true)
  const keys = days.map((d) => (d.result.ok ? d.result.key : ''))
  expect(new Set(keys).size).toBe(3)
  const ids = new Set(packed.map((i) => i.id))
  days.forEach((d) => d.result.ok && d.result.itemIds.forEach((id) => expect(ids.has(id)).toBe(true)))
  expect(days[0].weather?.feels).toBe(20)
  expect(days[1].weather).toBeNull()
})

test('planTrip explains an unusable suitcase in suitcase words', () => {
  const [day] = planTrip({ packed: [starter('white-tee')], dates: ['2026-12-04'], forecast: [] })
  expect(day.result.ok).toBe(false)
  expect(!day.result.ok && day.result.reason).not.toMatch(/closet/i)
})

test('suitcase: pick a start date, randomize looks for each day, save them to the planner', async () => {
  const bag = makeLocation({ id: 'bag', name: 'Suitcase', kind: 'suitcase' })
  const inBag = ['white-tee', 'black-tee', 'blue-jeans', 'black-jeans', 'white-sneakers'].map((id) => starter(id, { locationId: 'bag' }))
  const home = starter('gray-hoodie')
  const now = new Date()
  const start = isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2))
  const { repos } = await renderApp(routes, { initialUrl: '/suitcase', seed: { locations: [bag], items: [...inBag, home], profile: { onboardingCompletedAt: '2026-11-01T00:00:00Z', preferences: { trip: { suitcaseId: 'bag', days: 3, activities: [] } } } } })
  await waitFor(() => expect(screen.getByTestId('trip-outfits')).toBeOnTheScreen())
  await fireEvent.press(screen.getByTestId('trip-change-date'))
  await fireEvent.press(screen.getByTestId(`trip-start-${start}`))
  await waitFor(() => expect((repos.state.profile.preferences.trip as { startDate: string }).startDate).toBe(start))
  const dates = tripDates(start, 3)
  await waitFor(() => expect(screen.getByTestId(`trip-day-${dates[2]}`)).toBeOnTheScreen())
  expect(screen.getAllByText('Not planned.')).toHaveLength(3)

  await fireEvent.press(screen.getByTestId('trip-randomize'))
  await waitFor(() => expect(screen.getAllByTestId('outfit-collage')).toHaveLength(3))
  await fireEvent.press(screen.getByTestId(`trip-shuffle-${dates[1]}`))
  await fireEvent.press(screen.getByTestId('trip-save'))
  await waitFor(() => expect(repos.state.outfits).toHaveLength(3))
  const plan = repos.state.profile.preferences.weekPlan as Record<string, string>
  expect(dates.map((d) => plan[d])).toEqual(dates.map((d) => repos.state.outfits.find((o) => o.id === plan[d])?.id))
  repos.state.outfits.forEach((o) => o.itemIds.forEach((id) => expect(id).not.toBe('gray-hoodie')))
  await waitFor(() => expect(screen.getAllByText('In your planner.')).toHaveLength(3))
})

test('planner pages forward so trip days in later weeks are visible', async () => {
  await renderApp(routes, { initialUrl: '/plan' })
  expect(screen.getByText('This week')).toBeOnTheScreen()
  await fireEvent.press(screen.getByTestId('week-next'))
  await waitFor(() => expect(screen.getByText('Next week')).toBeOnTheScreen())
  await fireEvent.press(screen.getByTestId('week-prev'))
  await waitFor(() => expect(screen.getByText('This week')).toBeOnTheScreen())
})
