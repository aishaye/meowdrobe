import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'
import Locations from '@app/(tabs)/closet/locations'
import { renderApp } from '@/test/renderApp'
import { makeItem, makeLocation, makeSnapshot } from '@/test/fixtures'

const routes = { '(tabs)/closet/locations': Locations }

afterEach(() => jest.restoreAllMocks())

test('empty state invites to add the first place, then creates it with a kind', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/closet/locations' })
  await waitFor(() => expect(screen.getByText('No places yet.')).toBeOnTheScreen())
  await fireEvent.changeText(screen.getByLabelText('Name'), '  Berlin apartment ')
  await fireEvent.press(screen.getByRole('button', { name: 'Suitcase' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Add place' }))
  await waitFor(() => expect(screen.getByText('Berlin apartment')).toBeOnTheScreen())
  expect(repos.state.locations[0]).toMatchObject({ name: 'Berlin apartment', kind: 'suitcase' })
  expect(screen.getByLabelText('Name').props.value).toBe('')
})

test('duplicate names show the friendly error and nothing is created', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/closet/locations', seed: { locations: [makeLocation({ name: 'Home' })] } })
  await waitFor(() => expect(screen.getByText('Home')).toBeOnTheScreen())
  await fireEvent.changeText(screen.getByLabelText('Name'), 'home')
  await fireEvent.press(screen.getByRole('button', { name: 'Add place' }))
  await waitFor(() => expect(screen.getByText('You already have a place with this name')).toBeOnTheScreen())
  expect(repos.state.locations).toHaveLength(1)
})

test('renaming a place updates the list', async () => {
  await renderApp(routes, { initialUrl: '/closet/locations', seed: { locations: [makeLocation({ id: 'home', name: 'Home' })] } })
  await waitFor(() => expect(screen.getByText('Home')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Rename Home' }))
  await fireEvent.changeText(screen.getByLabelText('New name'), 'Flat')
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByText('Flat')).toBeOnTheScreen())
  expect(screen.queryByText('Home')).toBeNull()
})

test('deleting a place with items asks where to move them, moves them and drops snapshots', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const home = makeLocation({ id: 'home', name: 'Home' })
  const bag = makeLocation({ id: 'bag', name: 'Suitcase' })
  const { repos } = await renderApp(routes, {
    initialUrl: '/closet/locations',
    seed: { locations: [home, bag], items: [makeItem({ id: 'i1', locationId: 'home' }), makeItem({ id: 'i2', locationId: 'home' })], snapshots: [makeSnapshot({ id: 's1', locationId: 'home' })] },
  })
  const snapPath = 'me/snapshots/s1.jpg'
  await repos.storage.upload(snapPath, { bytes: new Uint8Array([1]), width: 1, height: 1, contentType: 'image/jpeg' })
  expect(repos.state.objects.has(snapPath)).toBe(true)
  await waitFor(() => expect(screen.getByText(/2 items/)).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Delete Home' }))
  expect(screen.getByText('Move 2 items to')).toBeOnTheScreen()
  await fireEvent.press(screen.getAllByRole('button', { name: 'Suitcase' }).at(-1)!)
  await fireEvent.press(screen.getByRole('button', { name: 'Delete place' }))
  await waitFor(() => expect(screen.queryByText('Home')).toBeNull())
  expect(repos.state.items.every((i) => i.locationId === 'bag')).toBe(true)
  expect(repos.state.snapshots).toEqual([])
  await waitFor(() => expect(repos.state.objects.has(snapPath)).toBe(false))
  expect(Alert.alert).toHaveBeenCalledTimes(1)
})

test('setting the current place is reflected with a label', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/closet/locations', seed: { locations: [makeLocation({ id: 'home', name: 'Home' })] } })
  await waitFor(() => expect(screen.getByText('Home')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Set Home as current' }))
  await waitFor(() => expect(screen.getByText('Current')).toBeOnTheScreen())
  expect(repos.state.profile.currentLocationId).toBe('home')
})

test('deleting a place whose pre-selected target was removed falls back to the next place', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const { repos } = await renderApp(routes, {
    initialUrl: '/closet/locations',
    seed: { locations: [makeLocation({ id: 'home', name: 'Home' }), makeLocation({ id: 'bag', name: 'Bag' }), makeLocation({ id: 'box', name: 'Box' })], items: [makeItem({ id: 'i1', locationId: 'home' })] },
  })
  await waitFor(() => expect(screen.getByText(/1 item/)).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Delete Home' }))
  expect(screen.getByText('Move 1 item to')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Delete Bag' }))
  await waitFor(() => expect(screen.queryByText('Bag')).toBeNull())
  await fireEvent.press(screen.getByRole('button', { name: 'Delete place' }))
  await waitFor(() => expect(screen.queryByText('Home')).toBeNull())
  expect(repos.state.items[0]?.locationId).toBe('box')
  const messages = (Alert.alert as jest.Mock).mock.calls.map((c) => String(c[1]))
  expect(messages.some((m) => m.includes('undefined'))).toBe(false)
})

test('double tap on delete triggers a single removal', async () => {
  let captured: Parameters<typeof Alert.alert>[2]
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => { captured = buttons })
  const { repos } = await renderApp(routes, { initialUrl: '/closet/locations', seed: { locations: [makeLocation({ id: 'home', name: 'Home' })] } })
  await waitFor(() => expect(screen.getByText('Home')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Delete Home' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Delete Home' }))
  expect(Alert.alert).toHaveBeenCalledTimes(1)
  const removeSpy = jest.spyOn(repos.locations, 'remove')
  await act(async () => { captured?.find((b) => b.style !== 'cancel')?.onPress?.() })
  await waitFor(() => expect(screen.queryByText('Home')).toBeNull())
  expect(removeSpy).toHaveBeenCalledTimes(1)
})
