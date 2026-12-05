import AsyncStorage from '@react-native-async-storage/async-storage'
import { useIsRestoring, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { CACHE_OWNER_KEY } from './local-flags'
import { QUERY_CACHE_KEY } from './persist'

/** Владелец, чьи данные сейчас вправе лежать в кэше в памяти. null — кэш ещё никем не «закреплён» (сразу после восстановления с диска). */
let claimedOwner: string | null = null
/** Проверки идут строго по очереди, чтобы запись владельца на диск не перегоняла друг друга. */
let queue: Promise<void> = Promise.resolve()

/**
 * Ключи запросов не привязаны к владельцу, поэтому при смене пользователя внутри процесса кэш сбрасывается.
 * Вызывается синхронно до рендера детей с новыми репозиториями. Повтор с тем же владельцем ничего не делает.
 */
export function clearCacheOnOwnerChange(qc: QueryClient, ownerId: string): void {
  if (claimedOwner !== null && claimedOwner !== ownerId) qc.clear()
  claimedOwner = ownerId
}

export function resetOwnerTracking(): void {
  claimedOwner = null
  queue = Promise.resolve()
}

export interface OwnerStorage {
  getItem(key: string): Promise<string | null>
  setItem(key: string, value: string): Promise<void>
  removeItem(key: string): Promise<void>
}

export interface EnsureCacheOwnerOptions {
  storage?: OwnerStorage
  /** false — проверка устарела (владелец уже сменился), ничего не делаем: за ней в очереди стоит актуальная. */
  isCurrent?: () => boolean
}

/**
 * Привязывает сохранённый на диске кэш к владельцу. Вызывать после восстановления кэша (useIsRestoring() === false).
 * - На диске записан другой владелец, метки нет или запись не читается: кэш в памяти очищается, если он ещё не закреплён
 *   за этим владельцем, и сохранённая копия удаляется, чтобы перезапуск в окне throttle не вернул чужие данные.
 *   Метки нет (первый запуск этой версии после обновления или свежая установка): кэш считается чужим —
 *   один раз теряется только офлайн‑копия.
 * - Владелец совпадает: кэш остаётся.
 * Затем записывается текущий владелец. Никогда не отклоняется.
 */
export function ensureCacheOwner(qc: QueryClient, ownerId: string, opts: EnsureCacheOwnerOptions = {}): Promise<void> {
  const storage = opts.storage ?? AsyncStorage
  const isCurrent = opts.isCurrent ?? (() => true)
  const run = queue.then(async () => {
    if (!isCurrent()) return
    let stored: string | null | undefined
    try {
      stored = await storage.getItem(CACHE_OWNER_KEY)
    } catch {
      stored = undefined // не знаем, чей кэш: считаем чужим
    }
    if (!isCurrent()) return
    const mismatch = stored !== ownerId
    const inMemoryForeign = claimedOwner === null ? mismatch : claimedOwner !== ownerId
    if (inMemoryForeign) qc.clear()
    claimedOwner = ownerId
    try {
      if (mismatch) await storage.removeItem(QUERY_CACHE_KEY)
      await storage.setItem(CACHE_OWNER_KEY, ownerId)
    } catch {
      // Не записали: при следующем запуске владелец не совпадёт и кэш очистится — безопасная сторона.
    }
  })
  queue = run.catch(() => {})
  return run
}

/**
 * Хук для DataGate: ждёт восстановления кэша с диска и проверки владельца, затем возвращает true.
 * Проверка повторяется при каждой смене ownerId; дети после первой проверки не размонтируются —
 * смену внутри процесса синхронно обрабатывает clearCacheOnOwnerChange.
 */
export function useCacheOwnerGuard(ownerId: string | null, storage?: OwnerStorage): boolean {
  const qc = useQueryClient()
  const isRestoring = useIsRestoring()
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (isRestoring || !ownerId) return
    let cancelled = false
    void ensureCacheOwner(qc, ownerId, { storage, isCurrent: () => !cancelled }).then(() => {
      if (!cancelled) setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [isRestoring, ownerId, qc, storage])
  return ready
}
