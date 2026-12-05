import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Linking } from 'react-native'
import Closet from '@app/(tabs)/closet/index'
import Choose from '@app/intake/choose'
import Review from '@app/intake/review'
import { renderApp } from '@/test/renderApp'
import { makeLocation, pickedImage } from '@/test/fixtures'

const routes = { '(tabs)/closet/index': Closet, 'intake/choose': Choose, 'intake/review': Review }
const seed = { locations: [makeLocation({ id: 'home', name: 'Home' }), makeLocation({ id: 'bag', name: 'Suitcase' })], profile: { currentLocationId: 'home' } }

test('take a photo → review with current place preselected → save → item appears in Closet', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { camera: [pickedImage()] } })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Take a photo' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  await waitFor(() => expect(screen.getByRole('button', { name: 'Home', selected: true })).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Shoes' }))
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Chelsea boots')
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(repos.state.items).toHaveLength(1))
  expect(repos.state.items[0]).toMatchObject({ name: 'Chelsea boots', category: 'shoes', locationId: 'home', source: 'photo' })
  expect(repos.state.items[0].images).toHaveLength(1)
  expect(repos.state.objects.size).toBe(1)
  await waitFor(() => expect(screen.getByText('Into the closet it goes.')).toBeOnTheScreen())
})

test('camera denied shows a toast with a Settings action and stays on the chooser', async () => {
  const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue()
  await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { camera: 'denied' } })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Take a photo' }))
  await waitFor(() => expect(screen.getByText('Camera access is off. Turn it on in Settings.')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Settings' }))
  expect(openSettings).toHaveBeenCalled()
  expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen()
  openSettings.mockRestore()
})

test('save without a category shows the validation text and nothing is created', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { camera: [pickedImage()] } })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Take a photo' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByText('Pick a category')).toBeOnTheScreen())
  expect(repos.state.items).toHaveLength(0)
})

test('Close is disabled while a save is in flight', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { camera: [pickedImage()] } })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Take a photo' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  repos.items.create = () => new Promise(() => {})
  await fireEvent.press(screen.getByRole('button', { name: 'Shoes' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled())
  expect(repos.state.items).toHaveLength(0)
})

test('upload failure keeps the card with Retry; retry attaches the photo to the same item', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { camera: [pickedImage()] } })
  repos.failNext('storage.upload', 'Network request failed')
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Take a photo' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Tops' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByText("You're offline. Try again when you're back online")).toBeOnTheScreen())
  expect(repos.state.items).toHaveLength(1)
  expect(repos.state.items[0].images).toHaveLength(0)
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }))
  await waitFor(() => expect(screen.getByText('Into the closet it goes.')).toBeOnTheScreen())
  expect(repos.state.items).toHaveLength(1)
  expect(repos.state.items[0].images).toHaveLength(1)
})

async function failSaveAfterUpload() {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { camera: [pickedImage()] } })
  // Сбой на addImage (всегда) — файл к этому моменту уже загружен в Storage
  repos.items.addImage = () => Promise.reject(new Error('Network request failed'))
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Take a photo' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Tops' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Retry' })).toBeOnTheScreen())
  expect(repos.state.items).toHaveLength(1)
  expect(repos.state.objects.size).toBe(1)
  return repos
}

test('discard after a failed save removes the uploaded file and the item row', async () => {
  const repos = await failSaveAfterUpload()
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(screen.getByText('All your clothes')).toBeOnTheScreen())
  await waitFor(() => expect(repos.state.items).toHaveLength(0))
  await waitFor(() => expect(repos.state.objects.size).toBe(0))
})

test('discard still closes and removes the row when the file cannot be removed', async () => {
  const repos = await failSaveAfterUpload()
  repos.failNext('storage.remove')
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(screen.getByText('All your clothes')).toBeOnTheScreen())
  await waitFor(() => expect(repos.state.items).toHaveLength(0))
  expect(repos.state.objects.size).toBe(1)
})

test('add without a photo creates a manual item', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Add without a photo' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  expect(screen.getByText('No photo')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Bags' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(repos.state.items).toHaveLength(1))
  expect(repos.state.items[0].source).toBe('manual')
})

test('closing the review without history goes to Closet', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { camera: [pickedImage()] } })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Take a photo' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(screen.getByText('All your clothes')).toBeOnTheScreen())
  expect(repos.state.items).toHaveLength(0)
})

test('manual add still works when the profile fetch fails', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  repos.profile.get = () => Promise.reject(new Error('boom'))
  await fireEvent.press(screen.getByRole('button', { name: 'Add without a photo' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  expect(screen.getByRole('button', { name: 'No place', selected: true })).toBeOnTheScreen()
})
