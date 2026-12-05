export interface SignedUrlSource {
  signedUrls(paths: string[]): Promise<Record<string, string>>
}

export interface SignedUrlLoader {
  /** URL для пути из кэша или одним батчем со всеми load() того же тика. undefined, если объекта нет. */
  load(path: string): Promise<string | undefined>
  /** Сброс кэша (смена пользователя). */
  clear(): void
}

const DEFAULT_TTL_MS = 55 * 60 * 1000

export function createSignedUrlLoader(source: SignedUrlSource, opts: { ttlMs?: number; now?: () => number } = {}): SignedUrlLoader {
  const ttl = opts.ttlMs ?? DEFAULT_TTL_MS
  const now = opts.now ?? Date.now
  const cache = new Map<string, { url: string; expiresAt: number }>()
  let queue: { path: string; resolve: (u: string | undefined) => void; reject: (e: unknown) => void }[] = []
  let scheduled = false
  // Пути, чей батч поставлен в очередь или уже в сети: повторный load() ждёт тот же промис.
  const inflight = new Map<string, Promise<string | undefined>>()

  const flush = async () => {
    scheduled = false
    const batch = queue
    queue = []
    const paths = [...new Set(batch.map((b) => b.path))]
    try {
      const urls = await source.signedUrls(paths)
      const at = now() + ttl
      for (const p of paths) if (urls[p]) cache.set(p, { url: urls[p], expiresAt: at })
      for (const b of batch) b.resolve(urls[b.path])
    } catch (e) {
      for (const b of batch) b.reject(e)
    } finally {
      // После ответа или ошибки путь снова доступен: из кэша или повторным запросом.
      for (const p of paths) inflight.delete(p)
    }
  }

  return {
    load(path) {
      const hit = cache.get(path)
      if (hit && hit.expiresAt > now()) return Promise.resolve(hit.url)
      const pending = inflight.get(path)
      if (pending) return pending
      const promise = new Promise<string | undefined>((resolve, reject) => {
        queue.push({ path, resolve, reject })
        if (!scheduled) {
          scheduled = true
          queueMicrotask(() => void flush())
        }
      })
      inflight.set(path, promise)
      return promise
    },
    clear() {
      // inflight не трогаем: уже ушедшие запросы завершатся и сами себя уберут.
      cache.clear()
    },
  }
}
