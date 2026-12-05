import { createSupabaseRepos } from '@/data/repos/supabase'

type Row = Record<string, unknown>
type Filter = { kind: 'eq'; col: string; value: unknown }
type RpcArgs = { p_id: string; p_name: string; p_notes?: string; p_item_ids?: string[] }

/** Минимальная имитация PostgREST: rpc('save_outfit') и select().eq().maybeSingle() для outfits. */
function fakeDb() {
  const outfits = new Map<string, Row>()
  let links: Row[] = []
  const log: string[] = []
  const rpcArgs: RpcArgs[] = []
  let loseNextRpcResponse = false
  let rpcError: { code?: string; message: string } | null = null
  const rpc = async (name: string, args: RpcArgs) => {
    log.push(`rpc ${name}`)
    rpcArgs.push(args)
    if (name !== 'save_outfit') throw new Error(`unexpected rpc ${name}`)
    if (rpcError) return { data: null, error: rpcError }
    const prev = outfits.get(args.p_id)
    outfits.set(args.p_id, { ...prev, id: args.p_id, name: args.p_name, notes: args.p_notes ?? null, created_at: '2026-11-11T00:00:00Z', updated_at: '2026-11-11T00:00:00Z' })
    links = links.filter((l) => l.outfit_id !== args.p_id)
    ;(args.p_item_ids ?? []).forEach((item_id, sort_order) => links.push({ outfit_id: args.p_id, item_id, sort_order }))
    if (loseNextRpcResponse) {
      loseNextRpcResponse = false
      return { data: null, error: { message: 'Network request failed' } }
    }
    return { data: null, error: null }
  }
  const exec = (q: { table: string; filters: Filter[] }) => {
    log.push(`select ${q.table}`)
    if (q.table !== 'outfits') throw new Error(`unexpected select ${q.table}`)
    const id = q.filters.find((f) => f.col === 'id')?.value
    const row = outfits.get(id as string)
    return { data: row ? { ...row, outfit_items: links.filter((l) => l.outfit_id === row.id) } : null, error: null }
  }
  const from = (table: string) => {
    const q = { table, filters: [] as Filter[] }
    const b = {
      select: () => b,
      eq: (col: string, value: unknown) => (q.filters.push({ kind: 'eq', col, value }), b),
      maybeSingle: () => b,
      then: (res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) => Promise.resolve().then(() => exec(q)).then(res, rej),
    }
    return b
  }
  return {
    client: { from, rpc } as never,
    outfits,
    log,
    rpcArgs,
    loseNextRpcResponse: () => (loseNextRpcResponse = true),
    failRpc: (e: { code?: string; message: string }) => (rpcError = e),
  }
}

const media = {} as never

test('outfit create is one RPC with the client id and the ordered item set, then a read', async () => {
  const db = fakeDb()
  const repos = createSupabaseRepos(db.client, 'me', media)
  const o = await repos.outfits.create({ name: 'Monday', notes: null, itemIds: ['a', 'b'] }, 'o-1')
  expect(o).toMatchObject({ id: 'o-1', name: 'Monday', itemIds: ['a', 'b'] })
  expect(db.log).toEqual(['rpc save_outfit', 'select outfits'])
  expect(db.rpcArgs[0]).toEqual({ p_id: 'o-1', p_name: 'Monday', p_item_ids: ['a', 'b'] })
})

test('retry after a lost RPC response: the same id updates name and items, one outfit', async () => {
  const db = fakeDb()
  const repos = createSupabaseRepos(db.client, 'me', media)
  db.loseNextRpcResponse()
  await expect(repos.outfits.create({ name: 'Monday', notes: null, itemIds: ['a'] }, 'o-1')).rejects.toMatchObject({ message: 'Network request failed' })
  const o = await repos.outfits.create({ name: 'Tuesday', notes: 'rain', itemIds: ['a', 'b'] }, 'o-1')
  expect(db.outfits.size).toBe(1)
  expect(o).toMatchObject({ id: 'o-1', name: 'Tuesday', notes: 'rain', itemIds: ['a', 'b'] })
})

test('update is the same RPC with the existing id', async () => {
  const db = fakeDb()
  const repos = createSupabaseRepos(db.client, 'me', media)
  await repos.outfits.create({ name: 'Monday', notes: null, itemIds: ['a'] }, 'o-1')
  db.log.length = 0
  const o = await repos.outfits.update('o-1', { name: 'Friday', notes: null, itemIds: ['b', 'a'] })
  expect(db.log).toEqual(['rpc save_outfit', 'select outfits'])
  expect(db.rpcArgs[1]).toEqual({ p_id: 'o-1', p_name: 'Friday', p_item_ids: ['b', 'a'] })
  expect(o).toMatchObject({ id: 'o-1', name: 'Friday', itemIds: ['b', 'a'] })
})

test('an RPC error is thrown as is (code preserved)', async () => {
  const db = fakeDb()
  const repos = createSupabaseRepos(db.client, 'me', media)
  db.failRpc({ code: '42501', message: 'item does not belong to you' })
  await expect(repos.outfits.create({ name: 'Monday', notes: null, itemIds: ['x'] }, 'o-1')).rejects.toMatchObject({ code: '42501' })
})
