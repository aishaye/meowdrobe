import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'
import Plan from '@app/(tabs)/plan/index'
import Outfits from '@app/(tabs)/plan/outfits'
import OutfitNew from '@app/(tabs)/plan/outfit/new'
import OutfitDetail from '@app/(tabs)/plan/outfit/[id]'
import { renderApp } from '@/test/renderApp'
import { makeItem, makeOutfit } from '@/test/fixtures'

const routes = { '(tabs)/plan/index': Plan, '(tabs)/plan/outfits': Outfits, '(tabs)/plan/outfit/new': OutfitNew, '(tabs)/plan/outfit/[id]': OutfitDetail }
const seed = { items: [makeItem({ id: 'coat', name: 'Black coat', category: 'outerwear' }), makeItem({ id: 'boots', name: 'Chelsea boots', category: 'shoes' }), makeItem({ id: 'packed', name: 'Packed tee', availability: 'packed' })] }

afterEach(() => jest.restoreAllMocks())

test('Weekly Planner shows the seven days with real progress; saved outfits list invites to build one', async () => {
  await renderApp(routes, { initialUrl: '/plan', seed })
  await waitFor(() => expect(screen.getByTestId('planned-count')).toHaveTextContent('0 of 7 days planned'))
  for (const d of ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']) expect(screen.getByTestId(`day-${d}`)).toBeOnTheScreen()
  await waitFor(() => expect(screen.getByText('Plan the week, skip the morning panic.')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'All saved outfits' }))
  await waitFor(() => expect(screen.getByText('No outfits yet.')).toBeOnTheScreen())
  expect(screen.getByRole('button', { name: 'Build an outfit' })).toBeOnTheScreen()
})

test('planning a saved outfit for a day is stored and counted from saved data', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/plan', seed: { ...seed, outfits: [makeOutfit({ id: 'o1', name: 'Office', itemIds: ['coat', 'boots'] })] } })
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Saved outfits' })[0]).toBeEnabled())
  await fireEvent.press(screen.getAllByRole('button', { name: 'Saved outfits' })[0])
  await fireEvent.press(screen.getByRole('button', { name: 'Use Office' }))
  await waitFor(() => expect(screen.getByTestId('planned-count')).toHaveTextContent('1 of 7 days planned'))
  expect(Object.values(repos.state.profile.preferences.weekPlan as Record<string, string>)).toEqual(['o1'])
  await waitFor(() => expect(screen.getByText('One day styled. Six more to go.')).toBeOnTheScreen())
})

test('builder lists only available items, requires one item, saves and shows the outfit', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/plan/outfit/new', seed })
  await waitFor(() => expect(screen.getByLabelText('Black coat')).toBeOnTheScreen())
  expect(screen.queryByLabelText('Packed tee')).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Save outfit' }))
  await waitFor(() => expect(screen.getByText('Pick at least one item')).toBeOnTheScreen())
  await fireEvent.press(screen.getByLabelText('Black coat'))
  await fireEvent.press(screen.getByLabelText('Chelsea boots'))
  expect(screen.getByText('2 items picked')).toBeOnTheScreen()
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Monday')
  await fireEvent.press(screen.getByRole('button', { name: 'Save outfit' }))
  await waitFor(() => expect(repos.state.outfits).toHaveLength(1))
  expect(repos.state.outfits[0]).toMatchObject({ name: 'Monday', itemIds: ['coat', 'boots'] })
  await waitFor(() => expect(screen.getByText('Monday')).toBeOnTheScreen())
  expect(screen.getByLabelText('Black coat')).toBeOnTheScreen()
})

test('an item archived while building gives a friendly error and refreshes the picker', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/plan/outfit/new', seed })
  await waitFor(() => expect(screen.getByLabelText('Black coat')).toBeOnTheScreen())
  await fireEvent.press(screen.getByLabelText('Black coat'))
  await repos.items.archive('coat')
  await fireEvent.press(screen.getByRole('button', { name: 'Save outfit' }))
  await waitFor(() => expect(screen.getByText("Some items are no longer in your wardrobe. Pick them again")).toBeOnTheScreen())
  await waitFor(() => expect(screen.queryByLabelText('Black coat')).toBeNull())
  expect(repos.state.outfits).toHaveLength(0)
})

test('a failed save retried from the builder keeps one outfit (the builder reuses its outfit id)', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/plan/outfit/new', seed })
  await waitFor(() => expect(screen.getByLabelText('Black coat')).toBeOnTheScreen())
  await fireEvent.press(screen.getByLabelText('Black coat'))
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Monday')
  repos.failNext('outfits.save', 'Network request failed')
  await fireEvent.press(screen.getByRole('button', { name: 'Save outfit' }))
  await waitFor(() => expect(screen.getByText("You're offline. Try again when you're back online")).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Save outfit' }))
  await waitFor(() => expect(screen.getByText('Monday')).toBeOnTheScreen())
  expect(repos.state.outfits).toHaveLength(1)
  expect(repos.state.outfits[0]).toMatchObject({ name: 'Monday', itemIds: ['coat'] })
})

test('detail shows items, edit replaces the set, delete asks and removes', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const { repos } = await renderApp(routes, { initialUrl: '/plan/outfit/o1', seed: { ...seed, outfits: [makeOutfit({ id: 'o1', name: 'Monday', itemIds: ['coat'] })] } })
  await waitFor(() => expect(screen.getByText('Monday')).toBeOnTheScreen())
  expect(screen.getByLabelText('Black coat')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Edit' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toHaveDisplayValue('Monday'))
  await fireEvent.press(screen.getByLabelText('Chelsea boots'))
  await fireEvent.press(screen.getByRole('button', { name: 'Save outfit' }))
  await waitFor(() => expect(repos.state.outfits[0].itemIds).toEqual(['coat', 'boots']))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Delete' })).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(repos.state.outfits).toHaveLength(0))
  expect(Alert.alert).toHaveBeenCalledTimes(1)
})
