import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'
import { createSupabaseAuth } from '@/data/repos/auth.supabase'

function fakeClient(over: { signOut?: jest.Mock; rpc?: jest.Mock } = {}) {
  const client = {
    auth: { signOut: over.signOut ?? jest.fn().mockResolvedValue({ error: null }) },
    rpc: over.rpc ?? jest.fn().mockResolvedValue({ error: null }),
  }
  return { client, repo: createSupabaseAuth(client as never) }
}

test('log out signs out this device only', async () => {
  const { client, repo } = fakeClient()
  await repo.signOut()
  expect(client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
})

test('log out offline succeeds: auth-js removes the local session before the revoke request', async () => {
  const { repo } = fakeClient({ signOut: jest.fn().mockResolvedValue({ error: new AuthRetryableFetchError('Network request failed', 0) }) })
  await expect(repo.signOut()).resolves.toBeUndefined()
})

test('log out surfaces other errors', async () => {
  const { repo } = fakeClient({ signOut: jest.fn().mockResolvedValue({ error: new AuthApiError('boom', 500, 'unexpected_failure') }) })
  await expect(repo.signOut()).rejects.toMatchObject({ message: 'boom' })
})

test('delete account: RPC error is thrown and nothing is signed out', async () => {
  const { client, repo } = fakeClient({ rpc: jest.fn().mockResolvedValue({ error: { code: '28000', message: 'not authenticated' } }) })
  await expect(repo.deleteAccount()).rejects.toMatchObject({ code: '28000' })
  expect(client.auth.signOut).not.toHaveBeenCalled()
})

test('delete account: a failing local sign-out after a successful RPC does not fail the deletion', async () => {
  const { client, repo } = fakeClient({ signOut: jest.fn().mockRejectedValue(new Error('subscriber threw')) })
  await expect(repo.deleteAccount()).resolves.toBeUndefined()
  expect(client.rpc).toHaveBeenCalledWith('delete_my_account')
  expect(client.auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
})
