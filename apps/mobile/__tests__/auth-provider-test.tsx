import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Text } from 'react-native'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider'
import { AuthGate } from '@/features/auth/AuthGate'

type Listener = (event: string, session: unknown) => void

function fakeClient(over: Partial<{ getSession: jest.Mock; signInAnonymously: jest.Mock }> = {}) {
  const listeners: Listener[] = []
  const auth = {
    getSession: over.getSession ?? jest.fn().mockResolvedValue({ data: { session: null }, error: null }),
    signInAnonymously: over.signInAnonymously ?? jest.fn().mockResolvedValue({ data: { session: { user: { id: 'anon-1' } } }, error: null }),
    onAuthStateChange: jest.fn((cb: Listener) => {
      listeners.push(cb)
      return { data: { subscription: { unsubscribe: jest.fn() } } }
    }),
    startAutoRefresh: jest.fn(),
    stopAutoRefresh: jest.fn(),
  }
  return { client: { auth } as never, auth, emit: (s: unknown, event = 'SIGNED_IN') => listeners.forEach((l) => l(event, s)) }
}

function Probe() {
  const { session, status } = useAuth()
  return <Text>{`${status}:${session?.user.id ?? 'none'}`}</Text>
}

const mount = (client: never) =>
  render(
    <ThemeProvider>
      <AuthProvider client={client}>
        <AuthGate>
          <Probe />
        </AuthGate>
      </AuthProvider>
    </ThemeProvider>,
  )

test('creates an anonymous session when none is stored', async () => {
  const { client, auth } = fakeClient()
  await mount(client)
  await waitFor(() => expect(screen.getByText('ready:anon-1')).toBeOnTheScreen())
  expect(auth.signInAnonymously).toHaveBeenCalledTimes(1)
})

test('reuses a stored session without signing in again', async () => {
  const { client, auth } = fakeClient({
    getSession: jest.fn().mockResolvedValue({ data: { session: { user: { id: 'stored-9' } } }, error: null }),
  })
  await mount(client)
  await waitFor(() => expect(screen.getByText('ready:stored-9')).toBeOnTheScreen())
  expect(auth.signInAnonymously).not.toHaveBeenCalled()
})

test('shows an error with Retry when sign-in fails, then recovers', async () => {
  const signIn = jest
    .fn()
    .mockResolvedValueOnce({ data: { session: null }, error: { message: 'Network request failed' } })
    .mockResolvedValueOnce({ data: { session: { user: { id: 'anon-2' } } }, error: null })
  const { client } = fakeClient({ signInAnonymously: signIn })
  await mount(client)
  await waitFor(() => expect(screen.getByText(/Network request failed/)).toBeOnTheScreen())
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Retry' }))
  })
  await waitFor(() => expect(screen.getByText('ready:anon-2')).toBeOnTheScreen())
})

test('after SIGNED_OUT a new anonymous session is created automatically', async () => {
  const signIn = jest
    .fn()
    .mockResolvedValueOnce({ data: { session: { user: { id: 'anon-1' } } }, error: null })
    .mockResolvedValueOnce({ data: { session: { user: { id: 'anon-2' } } }, error: null })
  const { client, emit } = fakeClient({ signInAnonymously: signIn })
  await mount(client)
  await waitFor(() => expect(screen.getByText('ready:anon-1')).toBeOnTheScreen())
  await act(async () => {
    emit(null, 'SIGNED_OUT')
  })
  await waitFor(() => expect(screen.getByText('ready:anon-2')).toBeOnTheScreen())
  expect(signIn).toHaveBeenCalledTimes(2)
})

test('offline cold start with an expired token is ready with the stored session instead of "Couldn\'t connect"', async () => {
  const { AuthRetryableFetchError } = jest.requireActual('@supabase/supabase-js')
  const { client, auth } = fakeClient({
    getSession: jest.fn().mockResolvedValue({ data: { session: null }, error: new AuthRetryableFetchError('Network request failed', 0) }),
  })
  const readStoredSession = jest.fn().mockResolvedValue({ access_token: 'a', refresh_token: 'r', expires_at: 1, user: { id: 'stored-9' } })
  await render(
    <ThemeProvider>
      <AuthProvider client={client} readStoredSession={readStoredSession}>
        <AuthGate>
          <Probe />
        </AuthGate>
      </AuthProvider>
    </ThemeProvider>,
  )
  await waitFor(() => expect(screen.getByText('ready:stored-9')).toBeOnTheScreen())
  expect(auth.signInAnonymously).not.toHaveBeenCalled()
})
