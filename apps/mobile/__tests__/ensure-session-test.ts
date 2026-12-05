import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'
import { ensureSession, parseStoredSession } from '@/data/auth'

const stale = { access_token: 'a', refresh_token: 'r', expires_at: 1, user: { id: 'u-1' } }

function fakeAuth(getSession: jest.Mock) {
  return {
    getSession,
    signInAnonymously: jest.fn().mockResolvedValue({ data: { session: { user: { id: 'anon' } } }, error: null }),
    onAuthStateChange: jest.fn(),
  } as never as Parameters<typeof ensureSession>[0] & { signInAnonymously: jest.Mock }
}

test('offline cold start with an expired token falls back to the stored session of the same owner', async () => {
  const auth = fakeAuth(jest.fn().mockResolvedValue({ data: { session: null }, error: new AuthRetryableFetchError('Network request failed', 0) }))
  const read = jest.fn().mockResolvedValue(stale)
  await expect(ensureSession(auth, read)).resolves.toBe(stale)
  expect(auth.signInAnonymously).not.toHaveBeenCalled()
})

test('network failure without a stored session is still an error', async () => {
  const auth = fakeAuth(jest.fn().mockResolvedValue({ data: { session: null }, error: new AuthRetryableFetchError('Network request failed', 0) }))
  await expect(ensureSession(auth, jest.fn().mockResolvedValue(null))).rejects.toThrow('Network request failed')
  await expect(ensureSession(auth)).rejects.toThrow('Network request failed')
  expect(auth.signInAnonymously).not.toHaveBeenCalled()
})

test('a non-network error is never swallowed, even with a stored session', async () => {
  const auth = fakeAuth(jest.fn().mockResolvedValue({ data: { session: null }, error: new AuthApiError('Invalid Refresh Token: Refresh Token Not Found', 400, 'refresh_token_not_found') }))
  const read = jest.fn().mockResolvedValue(stale)
  await expect(ensureSession(auth, read)).rejects.toThrow('Invalid Refresh Token')
  expect(read).not.toHaveBeenCalled()
})

test('a valid session and the anonymous fallback are unchanged', async () => {
  const valid = { user: { id: 'v' } }
  await expect(ensureSession(fakeAuth(jest.fn().mockResolvedValue({ data: { session: valid }, error: null })))).resolves.toBe(valid)
  const auth = fakeAuth(jest.fn().mockResolvedValue({ data: { session: null }, error: null }))
  await expect(ensureSession(auth, jest.fn().mockResolvedValue(stale))).resolves.toEqual({ user: { id: 'anon' } })
})

test('parseStoredSession accepts only a complete stored session', () => {
  expect(parseStoredSession(JSON.stringify(stale))).toEqual(stale)
  expect(parseStoredSession(null)).toBeNull()
  expect(parseStoredSession('not json')).toBeNull()
  expect(parseStoredSession(JSON.stringify({ access_token: 'a', refresh_token: 'r', expires_at: 1 }))).toBeNull()
  expect(parseStoredSession(JSON.stringify({ ...stale, refresh_token: undefined }))).toBeNull()
})
