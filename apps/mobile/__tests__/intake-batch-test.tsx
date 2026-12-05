import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { Alert } from 'react-native'
import Closet from '@app/(tabs)/closet/index'
import Choose from '@app/intake/choose'
import Review from '@app/intake/review'
import { renderApp } from '@/test/renderApp'
import { makeLocation, pickedImage } from '@/test/fixtures'

const routes = { '(tabs)/closet/index': Closet, 'intake/choose': Choose, 'intake/review': Review }
const seed = { locations: [makeLocation({ id: 'home', name: 'Home' })], profile: { currentLocationId: 'home' } }
const photos = [pickedImage(), pickedImage(), pickedImage()]

afterEach(() => jest.restoreAllMocks())

async function openBatch() {
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Add several photos' }))
  await waitFor(() => expect(screen.getByText('1 of 3')).toBeOnTheScreen())
}

async function saveCurrent(category: string) {
  await fireEvent.press(screen.getByRole('button', { name: category }))
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
}

test('queue walks through the photos with progress, skip and a final count', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { library: photos } })
  await openBatch()
  await saveCurrent('Tops')
  await waitFor(() => expect(screen.getByText('2 of 3')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Skip this photo' }))
  await waitFor(() => expect(screen.getByText('3 of 3')).toBeOnTheScreen())
  await saveCurrent('Shoes')
  await waitFor(() => expect(screen.getByText('2 items added')).toBeOnTheScreen())
  expect(repos.state.items.map((i) => i.category).sort()).toEqual(['shoes', 'tops'])
  expect(repos.state.items.every((i) => i.source === 'batch' && i.images.length === 1)).toBe(true)
})

test('closing on the 3rd card keeps the 2 saved items, asks to discard the rest, and the queue is empty afterwards', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { library: photos } })
  await openBatch()
  await saveCurrent('Tops')
  await waitFor(() => expect(screen.getByText('2 of 3')).toBeOnTheScreen())
  await saveCurrent('Bags')
  await waitFor(() => expect(screen.getByText('3 of 3')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Discard 1 remaining photo?', expect.stringContaining('2 saved items stay'), expect.anything(), expect.anything()))
  await waitFor(() => expect(screen.queryByText('3 of 3')).toBeNull())
  expect(repos.state.items).toHaveLength(2)
  // Без истории closeAll заменяет маршрут на Closet; очередь пуста — чузер откроется заново.
  await waitFor(() => expect(screen.getByText('All your clothes')).toBeOnTheScreen())
  // Открываем review без новой сессии: устаревшая сессия (без finish) показала бы карточку 3 of 3.
  await act(async () => { router.push('/intake/review') })
  await waitFor(() => expect(screen.getByText('Nothing to add right now.')).toBeOnTheScreen())
  expect(screen.queryByText('3 of 3')).toBeNull()
})

test('skipping a card whose save failed removes the photo-less item row', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { library: photos } })
  await openBatch()
  repos.failNext('storage.upload', 'Network request failed')
  await saveCurrent('Tops')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Retry' })).toBeOnTheScreen())
  expect(repos.state.items).toHaveLength(1)
  await fireEvent.press(screen.getByRole('button', { name: 'Skip this photo' }))
  await waitFor(() => expect(screen.getByText('2 of 3')).toBeOnTheScreen())
  await waitFor(() => expect(repos.state.items).toEqual([]))
})

test('cancelling the discard keeps the queue where it was', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style === 'cancel')?.onPress?.())
  await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { library: photos } })
  await openBatch()
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(Alert.alert).toHaveBeenCalled())
  await act(async () => {})
  expect(screen.getByRole('button', { name: 'Close' })).toBeOnTheScreen()
  expect(screen.queryByText('All your clothes')).toBeNull()
  expect(screen.getByText('1 of 3')).toBeOnTheScreen()
})

test('library limited to 20 photos and a failed compression shows the error on the card', async () => {
  const many = Array.from({ length: 25 }, () => pickedImage())
  // Карточка префетчит сжатие при открытии, поэтому первая ошибка уходит в префетч, вторая — в Save.
  await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { library: many, failPrepareFor: { uri: many[0].uri, times: 2 } } })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Add several photos' }))
  await waitFor(() => expect(screen.getByText('1 of 20')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Tops' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByText('Could not read this photo')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByText('2 of 20')).toBeOnTheScreen())
})
