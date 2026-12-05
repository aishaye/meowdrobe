import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'
import Closet from '@app/(tabs)/closet/index'
import SnapshotPage from '@app/(tabs)/closet/snapshot/[id]'
import Choose from '@app/intake/choose'
import Review from '@app/intake/review'
import { OFFLINE_COPY } from '@/lib/errors'
import { renderApp } from '@/test/renderApp'
import { makeItem, makeLocation, makeSnapshot, pickedImage } from '@/test/fixtures'

const routes = { '(tabs)/closet/index': Closet, '(tabs)/closet/snapshot/[id]': SnapshotPage, 'intake/choose': Choose, 'intake/review': Review }
const home = makeLocation({ id: 'home', name: 'Home' })

afterEach(() => jest.restoreAllMocks())

test('capture several together → snapshot saved with place and note → opens the snapshot page', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed: { locations: [home], profile: { currentLocationId: 'home' } }, media: { camera: [pickedImage()] } })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Capture several together' }))
  await waitFor(() => expect(screen.getByText("Items on this photo aren't searchable until you add them one by one")).toBeOnTheScreen())
  await fireEvent.changeText(screen.getByLabelText('Note'), 'Top shelf')
  await fireEvent.press(screen.getByRole('button', { name: 'Save snapshot' }))
  await waitFor(() => expect(repos.state.snapshots).toHaveLength(1))
  expect(repos.state.snapshots[0]).toMatchObject({ locationId: 'home', note: 'Top shelf' })
  expect(repos.state.snapshots[0].storagePath).toBe(`me/snapshots/${repos.state.snapshots[0].id}.jpg`)
  expect(repos.state.objects.has(repos.state.snapshots[0].storagePath)).toBe(true)
  await waitFor(() => expect(screen.getByText('Top shelf')).toBeOnTheScreen())
})

test('snapshot review without places explains how to create one and cannot save', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', media: { camera: [pickedImage()] } })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Capture several together' }))
  await waitFor(() => expect(screen.getByText('A snapshot needs a place. Add one first.')).toBeOnTheScreen())
  expect(screen.queryByRole('button', { name: 'Save snapshot' })).toBeNull()
  expect(repos.state.snapshots).toHaveLength(0)
})

test('closet shows a snapshot shelf for the selected place only', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/closet', seed: { locations: [home, makeLocation({ id: 'bag', name: 'Suitcase' })], snapshots: [makeSnapshot({ id: 's1', locationId: 'home', note: 'Drawer' })], items: [makeItem({ locationId: 'home' })] } })
  await repos.storage.upload('me/snapshots/s1.jpg', { bytes: new Uint8Array([1]), width: 1, height: 1, contentType: 'image/jpeg' })
  await waitFor(() => expect(screen.getByText('1 item')).toBeOnTheScreen())
  expect(screen.queryByText('Snapshots')).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Home' }))
  await waitFor(() => expect(screen.getByText('Snapshots')).toBeOnTheScreen())
  expect(screen.getByLabelText('Snapshot: Drawer')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Suitcase' }))
  await waitFor(() => expect(screen.queryByText('Snapshots')).toBeNull())
})

test('snapshot page lists derived items, adds an item from the photo and deletes with confirmation', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const { repos } = await renderApp(routes, { initialUrl: '/closet/snapshot/s1', seed: { locations: [home], snapshots: [makeSnapshot({ id: 's1', locationId: 'home', note: 'Drawer' })], items: [makeItem({ id: 'sock', name: 'Socks', category: 'other', sourceSnapshotId: 's1', locationId: 'home' })] } })
  await waitFor(() => expect(screen.getByText('Drawer')).toBeOnTheScreen())
  expect(screen.getByLabelText('Socks')).toBeOnTheScreen()

  await fireEvent.press(screen.getByRole('button', { name: 'Add item from this photo' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  expect(screen.getByText('No photo')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Tops' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(repos.state.items).toHaveLength(2))
  expect(repos.state.items[1]).toMatchObject({ source: 'snapshot', sourceSnapshotId: 's1', locationId: 'home' })

  await waitFor(() => expect(screen.getByRole('button', { name: 'Delete snapshot' })).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Delete snapshot' }))
  await waitFor(() => expect(repos.state.snapshots).toHaveLength(0))
  expect(repos.state.items.every((i) => i.sourceSnapshotId === null)).toBe(true)
})

test('double tap on Save snapshot creates one snapshot', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed: { locations: [home], profile: { currentLocationId: 'home' } }, media: { camera: [pickedImage()] } })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Capture several together' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save snapshot' })).toBeOnTheScreen())
  const save = screen.getByRole('button', { name: 'Save snapshot' })
  await fireEvent.press(save)
  await fireEvent.press(save)
  await waitFor(() => expect(repos.state.snapshots).toHaveLength(1))
  await waitFor(() => expect(screen.getByText('Add item from this photo')).toBeOnTheScreen())
  expect(repos.state.snapshots).toHaveLength(1)
  expect(repos.state.objects.size).toBe(1)
})

test('retry after a lost response with an edited note: one upload, one snapshot, the new note', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed: { locations: [home], profile: { currentLocationId: 'home' } }, media: { camera: [pickedImage()] } })
  // Первый create записывает строку, но ответ «теряется».
  const realCreate = repos.snapshots.create
  let calls = 0
  repos.snapshots.create = async (input) => {
    const snap = await realCreate(input)
    if (calls++ === 0) throw new Error('Network request failed')
    return snap
  }
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Capture several together' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save snapshot' })).toBeOnTheScreen())
  await fireEvent.changeText(screen.getByLabelText('Note'), 'first')
  await fireEvent.press(screen.getByRole('button', { name: 'Save snapshot' }))
  await waitFor(() => expect(screen.getByText(OFFLINE_COPY)).toBeOnTheScreen())
  await fireEvent.changeText(screen.getByLabelText('Note'), 'second')
  await fireEvent.press(screen.getByRole('button', { name: 'Save snapshot' }))
  await waitFor(() => expect(screen.getByText('Add item from this photo')).toBeOnTheScreen())
  expect(repos.state.objects.size).toBe(1)
  expect(repos.state.snapshots).toHaveLength(1)
  expect(repos.state.snapshots[0].note).toBe('second')
})
