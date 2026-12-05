import { randomUUID } from 'node:crypto'
import type { WaitlistEntryInput, WaitlistRepo, WaitlistRow } from './types'

export class MemoryWaitlistRepo implements WaitlistRepo {
  readonly rows: WaitlistRow[] = []
  private seq = 0
  private readonly batchSize: number
  private readonly now: () => Date
  private chain: Promise<unknown> = Promise.resolve()

  constructor(opts: { batchSize: number; now?: () => Date }) {
    this.batchSize = opts.batchSize
    this.now = opts.now ?? (() => new Date())
  }

  insertOrGet(entry: WaitlistEntryInput): Promise<{ status: 'created' | 'existing'; row: WaitlistRow }> {
    // Serialise through a promise chain so concurrent calls behave like a DB unique index.
    const run = this.chain.then(() => {
      const existing = this.rows.find((r) => r.email === entry.email)
      if (existing) return { status: 'existing' as const, row: existing }
      const position = ++this.seq
      const row: WaitlistRow = {
        ...entry,
        id: randomUUID(),
        position,
        batch: position <= this.batchSize ? 1 : 2,
        createdAt: this.now().toISOString(),
      }
      this.rows.push(row)
      return { status: 'created' as const, row }
    })
    this.chain = run.catch(() => undefined)
    return run
  }

  async countBatch(batch: 1 | 2): Promise<number> {
    return this.rows.filter((r) => r.batch === batch).length
  }

  async countRecentByIp(ipHash: string, since: string): Promise<number> {
    const t = Date.parse(since)
    return this.rows.filter((r) => r.ipHash === ipHash && Date.parse(r.createdAt) >= t).length
  }
}
