import type { Energy, Lie, Priority, ArchetypeKey } from '@/lib/archetype'

export interface WaitlistEntryInput {
  email: string
  energy: Energy
  lie: Lie
  priority: Priority
  archetype: ArchetypeKey
  consentAt: string // ISO
  source: string | null
  ipHash: string
  userAgent: string | null
}

export interface WaitlistRow extends WaitlistEntryInput {
  id: string
  position: number
  batch: 1 | 2
  createdAt: string // ISO
}

export interface WaitlistRepo {
  /** Вставляет запись или возвращает существующую по email. Атомарно. */
  insertOrGet(entry: WaitlistEntryInput): Promise<{ status: 'created' | 'existing'; row: WaitlistRow }>
  /** Сколько записей в батче. */
  countBatch(batch: 1 | 2): Promise<number>
  /** Сколько записей создано с этого ipHash начиная с момента `since` (ISO). */
  countRecentByIp(ipHash: string, since: string): Promise<number>
}
