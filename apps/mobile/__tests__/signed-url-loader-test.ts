import { createSignedUrlLoader } from '@/data/signed-url-loader'

test('batches loads issued in the same tick into one storage call and caches results', async () => {
  const signedUrls = jest.fn(async (paths: string[]) => Object.fromEntries(paths.map((p) => [p, `url:${p}`])))
  const loader = createSignedUrlLoader({ signedUrls }, { ttlMs: 1000, now: () => 0 })
  const [a, b] = await Promise.all([loader.load('x/1.jpg'), loader.load('x/2.jpg')])
  expect([a, b]).toEqual(['url:x/1.jpg', 'url:x/2.jpg'])
  expect(signedUrls).toHaveBeenCalledTimes(1)
  expect(signedUrls.mock.calls[0][0]).toEqual(['x/1.jpg', 'x/2.jpg'])
  await loader.load('x/1.jpg')
  expect(signedUrls).toHaveBeenCalledTimes(1)
})

test('expired entries are re-fetched and missing paths resolve to undefined', async () => {
  let t = 0
  const signedUrls = jest.fn(async (paths: string[]) => (paths.includes('gone') ? {} : Object.fromEntries(paths.map((p) => [p, `url:${p}@${t}`]))))
  const loader = createSignedUrlLoader({ signedUrls }, { ttlMs: 100, now: () => t })
  expect(await loader.load('p')).toBe('url:p@0')
  t = 150
  expect(await loader.load('p')).toBe('url:p@150')
  expect(await loader.load('gone')).toBeUndefined()
  expect(signedUrls).toHaveBeenCalledTimes(3)
})

test('a failed batch rejects all its loads and does not poison the cache', async () => {
  const signedUrls = jest.fn().mockRejectedValueOnce(new Error('Network request failed')).mockResolvedValue({ p: 'ok' })
  const loader = createSignedUrlLoader({ signedUrls }, { ttlMs: 1000, now: () => 0 })
  await expect(loader.load('p')).rejects.toThrow('Network request failed')
  expect(await loader.load('p')).toBe('ok')
})

test('a path requested again while its batch is in flight reuses the pending request', async () => {
  let release!: (v: Record<string, string>) => void
  const signedUrls = jest.fn(() => new Promise<Record<string, string>>((r) => (release = r)))
  const loader = createSignedUrlLoader({ signedUrls }, { ttlMs: 1000, now: () => 0 })
  const first = loader.load('p')
  await Promise.resolve() // батч ушёл в сеть
  const second = loader.load('p') // другой тик, ответ ещё не пришёл
  release({ p: 'url' })
  expect(await Promise.all([first, second])).toEqual(['url', 'url'])
  expect(signedUrls).toHaveBeenCalledTimes(1)
  // после ответа повторный load() того же пути берётся из кэша
  expect(await loader.load('p')).toBe('url')
  expect(signedUrls).toHaveBeenCalledTimes(1)
  // а load() другого пути снова идёт в сеть
  const third = loader.load('q')
  await Promise.resolve()
  expect(signedUrls).toHaveBeenCalledTimes(2)
  release({ q: 'urlq' })
  expect(await third).toBe('urlq')
})
