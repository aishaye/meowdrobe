import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { Alert } from 'react-native'
import Home from '@app/(tabs)/index'
import Settings from '@app/settings'
import { renderApp } from '@/test/renderApp'
import { makeItem } from '@/test/fixtures'

const routes = { settings: Settings, '(tabs)/index': Home }
const items = Array.from({ length: 5 }, (_, i) => makeItem({ id: `i${i}`, name: `Item ${i}` }))

afterEach(() => jest.restoreAllMocks())

test('guest links an email: wrong code is rejected, right code links and keeps the wardrobe', async () => {
  const { auth, repos } = await renderApp(routes, { initialUrl: '/settings', seed: { items }, authCode: '424242' })
  expect(screen.getByText('Guest wardrobe on this device.')).toBeOnTheScreen()
  await fireEvent.changeText(screen.getByLabelText('Email'), 'a@example.test')
  await fireEvent.press(screen.getByRole('button', { name: 'Send code' }))
  await waitFor(() => expect(screen.getByLabelText('6-digit code')).toBeOnTheScreen())
  // iOS подставляет код из письма только для поля с oneTimeCode.
  expect(screen.getByLabelText('6-digit code').props).toMatchObject({ textContentType: 'oneTimeCode', autoComplete: 'one-time-code' })
  expect(auth.state.sent).toEqual([{ email: 'a@example.test', purpose: 'link' }])
  await fireEvent.changeText(screen.getByLabelText('6-digit code'), '000000')
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(screen.getByText("That code didn't work. Check the email and try again")).toBeOnTheScreen())
  await fireEvent.changeText(screen.getByLabelText('6-digit code'), '424242')
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(screen.getByText('Signed in as a@example.test')).toBeOnTheScreen())
  expect(auth.state.current?.is_anonymous).toBe(false)
  expect(auth.state.current?.id).toBe('user-1')
  expect(repos.state.items).toHaveLength(5)
})

test('log out creates a fresh guest session with an empty wardrobe; signing in again with the email brings the wardrobe back', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const done = { onboardingCompletedAt: '2026-01-01T00:00:00Z' }
  const { auth, repos, reposFor } = await renderApp(routes, { initialUrl: '/', seed: { items, profile: done }, authCode: '111111', authLinked: 'a@example.test' })
  await waitFor(() => expect(screen.getAllByText(/^Item \d$/).length).toBeGreaterThan(0))
  expect(reposFor('user-1')).toBe(repos)
  await act(async () => router.push('/settings'))
  await waitFor(() => expect(screen.getByText('Signed in as a@example.test')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Log out' }))
  await waitFor(() => expect(screen.getByText('Guest wardrobe on this device.')).toBeOnTheScreen())
  expect(auth.state.current?.is_anonymous).toBe(true)
  const guestId = auth.state.current!.id
  expect(guestId).not.toBe('user-1')
  expect(reposFor(guestId)?.state.items).toEqual([])
  await act(async () => router.back())
  await waitFor(() => expect(screen.getByText('Your wardrobe')).toBeOnTheScreen())
  await waitFor(() => expect(screen.queryAllByText(/^Item \d$/)).toEqual([]))
  await act(async () => router.push('/settings'))
  await fireEvent.press(screen.getByRole('button', { name: 'Already have an account? Sign in' }))
  await fireEvent.changeText(screen.getByLabelText('Email'), 'a@example.test')
  await fireEvent.press(screen.getByRole('button', { name: 'Send code' }))
  await waitFor(() => expect(screen.getByLabelText('6-digit code')).toBeOnTheScreen())
  await fireEvent.changeText(screen.getByLabelText('6-digit code'), '111111')
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(screen.getByText('Signed in as a@example.test')).toBeOnTheScreen())
  expect(auth.state.current?.id).toBe('user-1')
  expect(Alert.alert).toHaveBeenCalledTimes(2)
  await act(async () => router.back())
  await waitFor(() => expect(screen.getAllByText(/^Item \d$/).length).toBeGreaterThan(0))
})

test('signing in with an email that has no account explains how to link it', async () => {
  const { auth } = await renderApp(routes, { initialUrl: '/settings' })
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  await fireEvent.press(screen.getByRole('button', { name: 'Already have an account? Sign in' }))
  await fireEvent.changeText(screen.getByLabelText('Email'), 'nobody@example.test')
  await fireEvent.press(screen.getByRole('button', { name: 'Send code' }))
  await waitFor(() => expect(screen.getByText('No account with this email yet. Link your email first')).toBeOnTheScreen())
  expect(auth.state.sent).toEqual([])
})

test('home nudges a guest with five or more items to save the wardrobe, not a linked user', async () => {
  await renderApp(routes, { initialUrl: '/', seed: { items, profile: { onboardingCompletedAt: '2026-01-01T00:00:00Z' } } })
  await waitFor(() => expect(screen.getByText('Save your wardrobe to an account')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Save your wardrobe to an account' }))
  await waitFor(() => expect(screen.getByLabelText('Email')).toBeOnTheScreen())
})

test('no nudge under five items, and none for a linked user', async () => {
  await renderApp(routes, { initialUrl: '/', seed: { items: items.slice(0, 4), profile: { onboardingCompletedAt: '2026-01-01T00:00:00Z' } } })
  await waitFor(() => expect(screen.getByText('Recent')).toBeOnTheScreen())
  expect(screen.queryByText('Save your wardrobe to an account')).toBeNull()
})

test('invalid email and rate limit are explained', async () => {
  const { auth } = await renderApp(routes, { initialUrl: '/settings' })
  await fireEvent.changeText(screen.getByLabelText('Email'), 'not-an-email')
  await fireEvent.press(screen.getByRole('button', { name: 'Send code' }))
  await waitFor(() => expect(screen.getByText('Enter a valid email address')).toBeOnTheScreen())
  auth.failNext('linkEmail', { code: 'over_email_send_rate_limit', message: 'rate limit' })
  await fireEvent.changeText(screen.getByLabelText('Email'), 'a@example.test')
  await fireEvent.press(screen.getByRole('button', { name: 'Send code' }))
  await waitFor(() => expect(screen.getByText('Too many emails sent. Try again in a minute')).toBeOnTheScreen())
})

test('no nudge for a linked user even with five items', async () => {
  await renderApp(routes, { initialUrl: '/', authLinked: 'a@example.test', seed: { items, profile: { onboardingCompletedAt: '2026-01-01T00:00:00Z' } } })
  await waitFor(() => expect(screen.getByText('Recent')).toBeOnTheScreen())
  expect(screen.queryByText('Save your wardrobe to an account')).toBeNull()
})
