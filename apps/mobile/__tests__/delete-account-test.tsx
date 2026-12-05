import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'
import Settings from '@app/settings'
import { renderApp } from '@/test/renderApp'
import { makeItem } from '@/test/fixtures'

const routes = { settings: Settings }
const image = { bytes: new Uint8Array([1]), width: 1, height: 1, contentType: 'image/jpeg' as const }

afterEach(() => jest.restoreAllMocks())

test('deleting data asks twice, removes files first, then the account, then starts a guest session', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const { auth, repos } = await renderApp(routes, { initialUrl: '/settings', seed: { items: [makeItem({ id: 'a' })] }, authLinked: 'a@example.test' })
  await repos.storage.upload('me/items/a/1.jpg', image)
  await waitFor(() => expect(screen.getByText('Signed in as a@example.test')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Delete my data' }))
  await waitFor(() => expect(auth.state.deleted).toEqual(['user-1']))
  expect(alert).toHaveBeenCalledTimes(2)
  expect(repos.state.objects.size).toBe(0)
  await waitFor(() => expect(screen.getByText('Guest wardrobe on this device.')).toBeOnTheScreen())
  expect(screen.getByText('Your data is deleted')).toBeOnTheScreen()
  expect(auth.state.current?.is_anonymous).toBe(true)
})

test('cancelling the second confirmation deletes nothing', async () => {
  let n = 0
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
    n += 1
    const pick = n === 1 ? buttons?.find((b) => b.style !== 'cancel') : buttons?.find((b) => b.style === 'cancel')
    pick?.onPress?.()
  })
  const { auth, repos } = await renderApp(routes, { initialUrl: '/settings', seed: { items: [makeItem({ id: 'a' })] }, authLinked: 'a@example.test' })
  await repos.storage.upload('me/items/a/1.jpg', image)
  await waitFor(() => expect(screen.getByText('Signed in as a@example.test')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Delete my data' }))
  await waitFor(() => expect(n).toBe(2))
  expect(auth.state.deleted).toEqual([])
  expect(repos.state.objects.size).toBe(1)
})

test('a network failure after the files are gone shows an error; retry finishes the job', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const { auth, repos } = await renderApp(routes, { initialUrl: '/settings', seed: { items: [makeItem({ id: 'a' })] }, authLinked: 'a@example.test' })
  await repos.storage.upload('me/items/a/1.jpg', image)
  await waitFor(() => expect(screen.getByText('Signed in as a@example.test')).toBeOnTheScreen())
  auth.failNext('deleteAccount', { message: 'Network request failed' })
  await fireEvent.press(screen.getByRole('button', { name: 'Delete my data' }))
  await waitFor(() => expect(screen.getByText("You're offline. Try again when you're back online")).toBeOnTheScreen())
  expect(repos.state.objects.size).toBe(0)
  expect(auth.state.deleted).toEqual([])
  await fireEvent.press(screen.getByRole('button', { name: 'Delete my data' }))
  await waitFor(() => expect(auth.state.deleted).toEqual(['user-1']))
})
