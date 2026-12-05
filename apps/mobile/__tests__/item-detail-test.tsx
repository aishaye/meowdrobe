import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'
import Closet from '@app/(tabs)/closet/index'
import ItemDetail from '@app/(tabs)/closet/item/[id]/index'
import ItemEdit from '@app/(tabs)/closet/item/[id]/edit'
import Move from '@app/item/move'
import { renderApp } from '@/test/renderApp'
import { makeItem, makeLocation } from '@/test/fixtures'

const routes = { '(tabs)/closet/index': Closet, '(tabs)/closet/item/[id]/index': ItemDetail, '(tabs)/closet/item/[id]/edit': ItemEdit, 'item/move': Move }
const seed = {
  locations: [makeLocation({ id: 'home', name: 'Home' }), makeLocation({ id: 'bag', name: 'Suitcase' })],
  items: [makeItem({ id: 'coat', name: 'Black coat', category: 'outerwear', locationId: 'home', primaryColor: 'black', images: [{ id: 'img1', itemId: 'coat', storagePath: 'me/items/coat/img1.jpg', width: 1, height: 1, sortOrder: 0 }] })],
}

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

test('detail shows title, place, colour and status; edit saves changes', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/closet/item/coat', seed })
  await waitFor(() => expect(screen.getByText('Black coat')).toBeOnTheScreen())
  expect(screen.getByText('Home')).toBeOnTheScreen()
  expect(screen.getByText('Black')).toBeOnTheScreen()
  expect(screen.getByText('Available')).toBeOnTheScreen()

  await fireEvent.press(screen.getByRole('button', { name: 'Edit' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Wool coat')
  await fireEvent.press(screen.getByRole('button', { name: 'Packed' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByText('Wool coat')).toBeOnTheScreen())
  expect(screen.getByText('Packed')).toBeOnTheScreen()
  expect(repos.state.items[0]).toMatchObject({ name: 'Wool coat', availability: 'packed' })
})

test('edit refuses to save without a category', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/closet/item/coat/edit', seed })
  await waitFor(() => expect(screen.getByLabelText('Name')).toHaveDisplayValue('Black coat'))
  await fireEvent.press(screen.getByRole('button', { name: 'Outerwear' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByText('Pick a category')).toBeOnTheScreen())
  expect(repos.state.items[0].category).toBe('outerwear')
})

test('move sheet changes the place of the item', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/closet/item/coat', seed })
  await fireEvent.press(await screen.findByRole('button', { name: 'Move' }))
  await waitFor(() => expect(screen.getByText('Move to')).toBeOnTheScreen())
  await fireEvent.press(await screen.findByRole('button', { name: 'Suitcase' }))
  await waitFor(() => expect(repos.state.items[0].locationId).toBe('bag'))
})

test('delete asks for confirmation, offers Undo for 5 seconds, then removes row and files', async () => {
  jest.useFakeTimers()
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const { repos } = await renderApp(routes, { initialUrl: '/closet', seed })
  await fireEvent.press(await screen.findByText('Black coat'))
  await repos.storage.upload('me/items/coat/img1.jpg', { bytes: new Uint8Array([1]), width: 1, height: 1, contentType: 'image/jpeg' })
  await waitFor(() => expect(screen.getByText('Black coat')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(screen.getByText('Item deleted')).toBeOnTheScreen())
  expect(repos.state.items[0].archivedAt).not.toBeNull()
  await act(async () => {
    jest.advanceTimersByTime(5000)
  })
  await waitFor(() => expect(repos.state.items).toHaveLength(0))
  expect(repos.state.objects.has('me/items/coat/img1.jpg')).toBe(false)
})

test('Undo restores the item and nothing is removed', async () => {
  jest.useFakeTimers()
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const { repos } = await renderApp(routes, { initialUrl: '/closet', seed })
  await fireEvent.press(await screen.findByText('Black coat'))
  await waitFor(() => expect(screen.getByText('Black coat')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Undo' })).toBeOnTheScreen())
  await act(async () => {
    jest.advanceTimersByTime(4000)
  })
  await fireEvent.press(screen.getByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(repos.state.items[0].archivedAt).toBeNull())
  await act(async () => {
    jest.advanceTimersByTime(6000)
  })
  expect(repos.state.items).toHaveLength(1)
})

test('double tap on Delete asks for confirmation only once', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
  await renderApp(routes, { initialUrl: '/closet', seed })
  await fireEvent.press(await screen.findByText('Black coat'))
  const del = await screen.findByRole('button', { name: 'Delete' })
  await fireEvent.press(del)
  await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))
  expect(alert).toHaveBeenCalledTimes(1)
})
