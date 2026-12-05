import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import Style from '@app/(tabs)/style/index'
import Plan from '@app/(tabs)/plan/index'
import { renderApp } from '@/test/renderApp'
import { makeItem } from '@/test/fixtures'
import { starterById, starterToNewItem } from '@/features/starter/catalog'
import type { Item } from '@/data/types'

function starter(id: string): Item {
  const n = starterToNewItem(starterById(id)!, null)
  return makeItem({ id, name: n.name, category: n.category, subcategory: n.subcategory ?? null, primaryColor: n.primaryColor, tags: n.tags ?? [], seasons: n.seasons ?? [], source: 'manual' })
}

const routes = { '(tabs)/style/index': Style, '(tabs)/plan/index': Plan }

test('starter-only closet: generate, reject (curious, no guilt), generate again, save to a day of the week', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/style', seed: { items: ['white-tee', 'black-tee', 'blue-jeans', 'black-jeans', 'white-sneakers'].map(starter) } })
  expect(screen.getByText('Set your city for weather-aware looks')).toBeOnTheScreen()
  await fireEvent.press(screen.getByTestId('randomize'))
  await waitFor(() => expect(screen.getByTestId('generated-look')).toBeOnTheScreen())
  expect(screen.getByText(/This is a look\.|Okay, this actually eats\./)).toBeOnTheScreen()
  await fireEvent.press(screen.getByTestId('reject'))
  await waitFor(() => expect(screen.getByText("Not the vibe? Let's try another one.")).toBeOnTheScreen())
  expect(screen.queryByTestId('generated-look')).toBeNull()
  await fireEvent.press(screen.getByTestId('generate'))
  await waitFor(() => expect(screen.getByTestId('generated-look')).toBeOnTheScreen())
  expect(screen.getByText('No forecast yet, so the weather was not taken into account.')).toBeOnTheScreen()
  await fireEvent.press(screen.getByTestId('plan-MON'))
  await waitFor(() => expect(repos.state.outfits).toHaveLength(1))
  await waitFor(() => expect(Object.values(repos.state.profile.preferences.weekPlan as Record<string, string>)).toEqual([repos.state.outfits[0].id]))
  expect(repos.state.outfits[0].itemIds.length).toBeGreaterThanOrEqual(3)
  await waitFor(() => expect(screen.getByText('Saved. Iconic.')).toBeOnTheScreen())
})

test('empty closet: confused cat explains and offers real next steps', async () => {
  await renderApp(routes, { initialUrl: '/style' })
  await fireEvent.press(screen.getByTestId('generate'))
  await waitFor(() => expect(screen.getByText(/Your closet is empty/)).toBeOnTheScreen())
  expect(screen.getByRole('button', { name: 'Pick from the Starter Wardrobe' })).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Add your clothes' })).toBeOnTheScreen()
})
