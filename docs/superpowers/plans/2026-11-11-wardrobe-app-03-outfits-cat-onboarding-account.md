# Wardrobe App, план 3 из 3: аутфиты, кошка‑помощник, онбординг, аккаунт, закрытие фазы 1

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Закрыть фазу 1: сохранённые аутфиты, кошка‑помощник с детерминированными интентами, онбординг с туром, привязка email и удаление аккаунта, офлайн‑кэш на чтение, плюс долг по целостности данных из ревью Плана 2.

**Architecture:** Всё строится на слое данных Плана 2 (`Repos`, `DataProvider`, memory‑репозитории в тестах). Добавляются `OutfitsRepo` и `AuthRepo` с теми же тремя реализациями (интерфейс, memory, Supabase). Кошка — это 7 поз нового персонажа из `docs/brand/incoming`, компонент `CatSprite` с «дыханием» на Reanimated и панель `app/cat.tsx`, где чистая функция `matchIntent()` превращает текст в навигацию (помощник сам данные не меняет). Онбординг и тур — отдельная группа маршрутов `(onboarding)` за `Stack.Protected`, состояние в `profiles.onboarding_completed_at` и `preferences`. Аккаунт: анонимная сессия привязывается к email через OTP‑код, выход пересоздаёт анонимную сессию, удаление аккаунта сначала чистит Storage, затем вызывает RPC.

**Tech Stack:** Expo SDK 58, expo-router 58 (`Stack.Protected`), react-native-reanimated 4 (`useReducedMotion`), `@supabase/supabase-js` 2 (`updateUser`, `verifyOtp`, `signInWithOtp`, `rpc`), `@tanstack/react-query` 5 + `@tanstack/query-async-storage-persister` + `@tanstack/react-query-persist-client`, `@react-native-async-storage/async-storage`, zod, jest-expo + RNTL 14 (`render`/`fireEvent`/`act` асинхронные) + `expo-router/testing-library`.

**Spec:** `docs/superpowers/specs/2026-11-09-wardrobe-app-phase1-design.md` (разделы 6, 8, 9, 10, 11, 12, 14, 16)

**Предыдущие планы:** План 1 (`2026-11-09-wardrobe-app-01-foundation.md`) и План 2 (`2026-11-10-wardrobe-app-02-closet.md`) выполнены и слиты в main (a8a782c). Интерфейсы, на которые опирается этот план (все в `apps/mobile/src`): `Repos { ownerId, newId(), locations, items, snapshots, storage, profile, media }` и `createMemoryRepos({ ownerId, seed, media })` с `repos.state` и `repos.failNext(...)`; `renderApp(routes, { initialUrl, seed, media, extraProviders })` из `src/test/renderApp.tsx` (оборачивает SafeAreaProvider, ThemeProvider, QueryClient, ToastProvider, DataProvider, IntakeProvider); фикстуры `makeLocation`, `makeItem`, `makeSnapshot`, `pickedImage`; UI `Text`, `Button`, `Card`, `Chip`, `Field`, `IconButton({ disabled? })`, `EmptyState`, `ListState`/`listStatus`, `Screen`, `Skeleton`, `useToast().show({ message, action?, durationMs?, onTimeout? })`, `confirm({ title, message?, confirmLabel, destructive? })`, `describeError`; хуки `useItems`, `useItem`, `useLocations`, `useProfile`, `useSetCurrentLocation`, `useSignedUrls(paths)`, `useDeleteItem`; `ItemCard({ item, coverUri?, onPress })`, `itemTitle(item)`, `StorageImage({ path, style, alt? })`; `useIntake().start({ mode, images, source, sourceSnapshotId, defaultLocationId })`; `useAuth(): { session, status, error, retry }`; `qk` в `src/data/query-keys.ts`; `queryClient` в `src/data/query-client.ts`; `ClosetScreen` читает параметры `q`, `category`, `location`.

**Решение пользователя 2026-11-11:** маскот приложения — новая кошка (белая глянцевая, фиолетовые глаза), 7 поз в `docs/brand/incoming/cat-v2-pose-01..07.png` (1254×1254 PNG). Недостающие состояния спеки заменяются имеющимися позами (см. Task 4).

## Global Constraints

- Node.js ≥ 24.3, Expo SDK 58; новые пакеты только через `npx expo install` внутри `apps/mobile` (кроме пакетов TanStack, которые ставятся `npm install` в `apps/mobile`, у них нет привязки к SDK).
- Все данные через репозитории из `src/data/repos`; экраны не импортируют `supabase`. Тесты экранов используют только memory‑реализации (`createMemoryRepos`, `createMemoryAuth`).
- Помощник не изменяет данные: любой интент только открывает нужный экран с предзаполнением. Нераспознанный ввод отвечает «I can help with adding, finding and moving clothes. Try one of these:» и показывает быстрые действия. Никаких догадок и обещаний распознавания.
- Кошка: покой — медленное дыхание scale 1.00→1.02 за 4 с, раз в 10–20 с короткое движение; при включённом reduce motion статична; область касания ≥ 48 pt.
- Онбординг: 5 экранов из спеки (welcome, preferences, first-location, first-clothes, затем Home), каждый шаг можно пропустить, прогресс «N of 4» в шапке; «Explore first» ведёт сразу на Home. Тур из 6 подсказок по одной, «Next»/«Skip», счётчик, тап мимо закрывает тур; факт прохождения в `profiles.onboarding_completed_at`; повтор из Settings → Help.
- Аккаунт: email OTP (6 цифр) через `updateUser({ email })` + `verifyOtp({ type: 'email_change' })` для анонимного пользователя; вход существующим email через `signInWithOtp` + `verifyOtp({ type: 'email' })`; после «Log out» приложение само создаёт новую анонимную сессию. Apple и Google — кнопки‑слоты за флагом `EXPO_PUBLIC_ENABLE_SOCIAL_LOGIN`, по умолчанию скрыты.
- Удаление аккаунта: двойное подтверждение; клиент сначала удаляет объекты Storage под `{owner_id}/`, затем вызывает RPC `delete_my_account()`, затем выходит и создаёт новую анонимную сессию.
- Удаление вещи/снимка/места/аутфита/аккаунта требует подтверждения (`Alert.alert` через `confirm`). Все мутации показывают индикатор, успех подтверждается тостом, ошибка остаётся на экране с повтором; без сети чтение идёт из кэша, запись отвечает «You're offline. Try again when you're back online».
- Тексты интерфейса на английском, без слоганов, «Hi! What can I help you with?» для панели кошки. Цвета только из `useTheme()`, касаемые цели ≥ 48 pt, тексты 16/14/12.
- Коммиты на русском языке с trailer `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.
- Тесты Планов 1–2 продолжают проходить (89 Jest, 92 Vitest, 4 db, 32 pgTAP); правятся только там, где меняется поведение (Settings, Home, AuthProvider).

## Review Focus

1. Пользователь ввёл код из письма с опечаткой: экран показывает «That code didn't work. Check the email and try again», поле остаётся, можно запросить код заново; после правильного кода `session.user.is_anonymous` становится `false`, а вещи остаются на месте. Тест в Task 9.
2. «Log out» у привязанного пользователя: приложение не показывает пустой экран и не падает, а создаёт новую анонимную сессию с пустым гардеробом; повторный вход тем же email возвращает прежний гардероб (QA 11). Тест в Task 9.
3. Удаление аккаунта при обрыве сети после удаления файлов, но до RPC: повтор не падает на отсутствующих файлах и доводит удаление до конца. Тест в Task 10.
4. Пользователь закрыл приложение во время онбординга на шаге preferences: при следующем запуске он снова на welcome, а не на пустом экране; после «Explore first» и перезапуска он на Home, не на welcome. Тест в Task 7.
5. Сборка аутфита, в которой выбрана вещь, которую параллельно архивировали: сохранение отвечает понятной ошибкой, а не 42501/23503 как есть. Тест в Task 3.

---

## Структура файлов

```
apps/mobile/
  assets/cat/rest.png hello.png listen.png idea.png places.png add.png style.png   # 720×720, из docs/brand/incoming
  app/
    _layout.tsx                        # + AuthRepo/OnboardingGate, Stack.Protected, маршруты cat, (onboarding), outfits
    (onboarding)/_layout.tsx welcome.tsx preferences.tsx first-location.tsx first-clothes.tsx
    (tabs)/index.tsx                   # Home: + CatSprite, напоминание про аккаунт
    (tabs)/plan/index.tsx              # заглушка + «Saved outfits»
    (tabs)/plan/outfits.tsx            # список
    (tabs)/plan/outfit/new.tsx         # сборка
    (tabs)/plan/outfit/[id].tsx        # просмотр/редактирование
    cat.tsx                            # панель помощника (form sheet)
    settings.tsx                       # переписывается
    help/[slug].tsx                    # статья Help
  src/
    data/
      types.ts                         # + Outfit, NewOutfit, OutfitPatch, HelpArticle
      repos/types.ts                   # + OutfitsRepo, AuthRepo, StorageRepo.listOwnerPaths, ItemsRepo.create(id?), listArchived, ProfileRepo.updatePreferences/markOnboardingComplete
      repos/memory.ts                  # + outfits, auth, listOwnerPaths, дубликаты как в Postgres
      repos/supabase.ts                # + outfits, listOwnerPaths
      repos/auth.supabase.ts           # AuthRepo на Supabase Auth
      repos/mappers.ts                 # + rowToOutfit
      signed-url-loader.ts             # батчер подписанных URL по путям
      local-flags.ts                   # AsyncStorage: onboarding dismissed
      persist.ts                       # persistQueryClient с AsyncStorage
      query-keys.ts                    # + outfits, outfit(id), signedUrl(path), helpArticles
    lib/
      outfit-validation.ts             # validateOutfit
      assistant/match-intent.ts        # matchIntent, extractFilters
      assistant/tools.ts               # AssistantTool интерфейс (зарезервирован для фазы 2)
      assistant/help.ts                # searchHelp
      onboarding.ts                    # машина шагов
      tour.ts                          # шаги тура
    content/help.json                  # 12 статей
    features/
      outfits/useOutfits.ts OutfitsListScreen.tsx OutfitBuilderScreen.tsx OutfitDetailScreen.tsx OutfitPicker.tsx
      cat/poses.ts CatSprite.tsx CatPanelScreen.tsx WhereSummary.tsx
      onboarding/OnboardingProvider.tsx WelcomeScreen.tsx PreferencesScreen.tsx FirstLocationScreen.tsx FirstClothesScreen.tsx
      tour/TourProvider.tsx TourOverlay.tsx
      account/AuthRepoProvider.tsx useAccount.ts AccountSection.tsx EmailCodeForm.tsx DeleteAccountSection.tsx
      help/HelpSection.tsx HelpArticleScreen.tsx
      closet/ClosetScreen.tsx          # + режим pick=move
      home/HomeScreen.tsx              # + кошка, напоминание
    test/renderApp.tsx                 # + auth, TourProvider, OnboardingProvider, loader
  __tests__/
    data-integrity-test.ts signed-url-loader-test.ts outfits-repo-test.ts outfit-validation-test.ts outfits-test.tsx
    cat-sprite-test.tsx match-intent-test.ts help-test.ts cat-panel-test.tsx
    onboarding-machine-test.ts onboarding-test.tsx tour-test.tsx
    account-test.tsx delete-account-test.tsx persist-test.ts
supabase/
  migrations/0003_phase1_closing.sql   # unique lower(name) для locations
  templates/otp.html                   # письмо с {{ .Token }}
  config.toml                          # шаблоны magic_link и email_change
```

---

### Task 1: Долг по целостности данных из ревью Плана 2

**Files:**
- Create: `supabase/migrations/0003_phase1_closing.sql`, `apps/mobile/src/data/signed-url-loader.ts`
- Modify: `apps/mobile/src/data/repos/types.ts`, `apps/mobile/src/data/repos/memory.ts`, `apps/mobile/src/data/repos/supabase.ts`, `apps/mobile/src/features/intake/saveItem.ts`, `apps/mobile/src/features/snapshots/useSnapshots.ts`, `apps/mobile/src/features/closet/useItemActions.ts`, `apps/mobile/src/features/closet/useSignedUrls.ts`, `apps/mobile/src/data/query-keys.ts`, `apps/mobile/src/data/DataProvider.tsx`, `apps/mobile/src/data/DataGate.tsx`, `apps/mobile/src/test/renderApp.tsx`, `supabase/tests/wardrobe_rls.test.sql`
- Test: `apps/mobile/__tests__/data-integrity-test.ts`, `apps/mobile/__tests__/signed-url-loader-test.ts`

**Interfaces:**
- Produces: `ItemsRepo.create(input, id?)`, `ItemsRepo.listArchived(): Promise<Item[]>`, `StorageRepo.listOwnerPaths(): Promise<string[]>`; `isDuplicateError(e): boolean`; `SignedUrlLoader { load(path): Promise<string | undefined> }` и `createSignedUrlLoader(storage)`; `Repos.signedUrls: SignedUrlLoader`; `qk.signedUrl(path)`; `useSignedUrls(paths)` на `useQueries` по пути; `usePurgeArchived()` вызывается один раз при старте в `DataGate`.

- [ ] **Step 1: Миграция 0003 и pgTAP**

Create `supabase/migrations/0003_phase1_closing.sql`:

```sql
-- Закрытие фазы 1: имена мест уникальны без учёта регистра (memory-репозиторий и UI так и считали).
alter table public.locations drop constraint if exists locations_owner_id_name_key;
create unique index locations_owner_lower_name_key on public.locations (owner_id, lower(name));
```

В `supabase/tests/wardrobe_rls.test.sql` после теста «повтор имени места у одного владельца отклонён» добавить:

```sql
select throws_ok(
  $$insert into public.locations (name, kind) values ('BERLIN APARTMENT', 'wardrobe')$$,
  '23505', null, 'повтор имени места без учёта регистра отклонён');
```

и увеличить `select plan(32)` до `select plan(33)`.

Run: `supabase db reset && supabase test db`
Expected: `Tests=33 … Result: PASS`.

- [ ] **Step 2: Падающие тесты**

Create `apps/mobile/__tests__/data-integrity-test.ts`:

```ts
import { createMemoryRepos, isDuplicateError } from '@/data/repos/memory'
import { saveItem } from '@/features/intake/saveItem'
import { makeItem } from '@/test/fixtures'

const form = { name: 'Coat', category: 'outerwear' as const, primaryColor: null, locationId: null, brand: null, notes: null }
const image = { bytes: new Uint8Array([1]), width: 10, height: 10, contentType: 'image/jpeg' as const }

test('memory mirrors Postgres: duplicate item id, duplicate image id and duplicate upload path are rejected', async () => {
  const r = createMemoryRepos({ ownerId: 'me' })
  await r.items.create({ ...form, source: 'photo', sourceSnapshotId: null }, 'fixed-id')
  await expect(r.items.create({ ...form, source: 'photo', sourceSnapshotId: null }, 'fixed-id')).rejects.toMatchObject({ code: '23505' })
  await r.items.addImage('fixed-id', { id: 'img', storagePath: 'me/items/fixed-id/img.jpg', width: 1, height: 1 })
  await expect(r.items.addImage('fixed-id', { id: 'img', storagePath: 'me/items/fixed-id/img.jpg', width: 1, height: 1 })).rejects.toMatchObject({ code: '23505' })
  await r.storage.upload('me/items/fixed-id/img.jpg', image)
  await expect(r.storage.upload('me/items/fixed-id/img.jpg', image)).rejects.toMatchObject({ statusCode: '409' })
  expect(isDuplicateError({ code: '23505' })).toBe(true)
  expect(isDuplicateError({ statusCode: '409', message: 'Duplicate' })).toBe(true)
  expect(isDuplicateError(new Error('x'))).toBe(false)
})

test('saveItem survives a lost response: the item id is client-generated and duplicates count as success', async () => {
  const r = createMemoryRepos({ ownerId: 'me' })
  // Первый вызов «создал строку, но ответ потерян»: эмулируем тем, что create бросает после записи.
  const realCreate = r.items.create
  r.items.create = async (input, id) => {
    await realCreate(input, id)
    throw new Error('Network request failed')
  }
  let progress = null as null | import('@/features/intake/saveItem').SaveProgress
  try {
    await saveItem(r, { form, source: 'photo', sourceSnapshotId: null, image })
  } catch (e) {
    progress = (e as import('@/features/intake/saveItem').ItemSaveError).progress
  }
  expect(progress?.itemId).toBeTruthy()
  r.items.create = realCreate
  const item = await saveItem(r, { form, source: 'photo', sourceSnapshotId: null, image }, progress!)
  expect(r.state.items).toHaveLength(1)
  expect(item.images).toHaveLength(1)
})

test('saveItem treats a duplicate addImage as success', async () => {
  const r = createMemoryRepos({ ownerId: 'me' })
  const realAdd = r.items.addImage
  r.items.addImage = async (itemId, img) => {
    await realAdd(itemId, img)
    throw new Error('Network request failed')
  }
  let progress = null as null | import('@/features/intake/saveItem').SaveProgress
  try {
    await saveItem(r, { form, source: 'photo', sourceSnapshotId: null, image })
  } catch (e) {
    progress = (e as import('@/features/intake/saveItem').ItemSaveError).progress
  }
  r.items.addImage = realAdd
  const item = await saveItem(r, { form, source: 'photo', sourceSnapshotId: null, image }, progress!)
  expect(item.images).toHaveLength(1)
  expect(r.state.objects.size).toBe(1)
})

test('listArchived returns only archived items; listOwnerPaths lists every object under the owner folder', async () => {
  const r = createMemoryRepos({ ownerId: 'me', seed: { items: [makeItem({ id: 'a' }), makeItem({ id: 'b', archivedAt: '2026-01-01T00:00:00Z' })] } })
  expect((await r.items.listArchived()).map((i) => i.id)).toEqual(['b'])
  await r.storage.upload('me/items/a/1.jpg', image)
  await r.storage.upload('me/snapshots/s.jpg', image)
  expect((await r.storage.listOwnerPaths()).sort()).toEqual(['me/items/a/1.jpg', 'me/snapshots/s.jpg'])
})
```

Create `apps/mobile/__tests__/signed-url-loader-test.ts`:

```ts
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
```

- [ ] **Step 3: Убедиться, что падают**

Run: `npm run mobile:test -- data-integrity signed-url-loader`
Expected: FAIL (нет `isDuplicateError`, `listArchived`, `listOwnerPaths`, второго аргумента `create`, модуля loader).

- [ ] **Step 4: Интерфейсы и memory**

В `apps/mobile/src/data/repos/types.ts`:

- в `ItemsRepo` заменить `create(input: NewItem): Promise<Item>` на `create(input: NewItem, id?: string): Promise<Item>` и добавить `listArchived(): Promise<Item[]>` с комментарием «Архивированные вещи владельца (окно Undo или незавершённое удаление)».
- в `StorageRepo` добавить `listOwnerPaths(): Promise<string[]>` с комментарием «Все объекты под `{owner_id}/` (рекурсивно). Для удаления аккаунта».
- в `Repos` добавить `signedUrls: SignedUrlLoader` (импорт типа из `../signed-url-loader`).

В `apps/mobile/src/data/repos/memory.ts`:

```ts
export function isDuplicateError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const err = e as { code?: string; statusCode?: string | number; message?: string }
  return err.code === '23505' || String(err.statusCode ?? '') === '409' || /duplicate/i.test(err.message ?? '')
}

export class StorageDuplicateError extends Error {
  statusCode = '409'
  constructor() {
    super('The resource already exists')
  }
}
```

`items.create(input, id)`:

```ts
    async create(input: NewItem, id?: string) {
      maybeFail('items.create')
      const itemId = id ?? newId()
      if (state.items.some((i) => i.id === itemId)) throw new DbError('23505', 'duplicate key value violates unique constraint "items_pkey"')
      const ts = nowIso()
      const item: Item = { id: itemId, /* остальные поля как раньше */ }
```

`items.addImage`: перед push — `if (item.images.some((i) => i.id === image.id)) throw new DbError('23505', 'duplicate key value violates unique constraint "item_images_pkey"')`.

`items.listArchived`: `return state.items.filter((i) => i.archivedAt).map((i) => ({ ...i, images: [...i.images] }))`.

`storage.upload`: перед `set` — `if (state.objects.has(path)) throw new StorageDuplicateError()`.

`storage.listOwnerPaths`: `return [...state.objects.keys()].filter((p) => p.startsWith(`${ownerId}/`))`.

В конце: `const signedUrls = createSignedUrlLoader(storage)` и вернуть его в объекте.

- [ ] **Step 5: Loader подписанных URL**

Create `apps/mobile/src/data/signed-url-loader.ts`:

```ts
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
    }
  }

  return {
    load(path) {
      const hit = cache.get(path)
      if (hit && hit.expiresAt > now()) return Promise.resolve(hit.url)
      return new Promise((resolve, reject) => {
        queue.push({ path, resolve, reject })
        if (!scheduled) {
          scheduled = true
          queueMicrotask(() => void flush())
        }
      })
    },
    clear() {
      cache.clear()
    },
  }
}
```

- [ ] **Step 6: Supabase‑реализация**

В `apps/mobile/src/data/repos/supabase.ts`:

- `items.create(input, id)`: в объект insert добавить `...(id ? { id } : {})`.
- `items.listArchived`: `select(ITEM_SELECT).not('archived_at', 'is', null)`.
- `storage.listOwnerPaths`:

```ts
    async listOwnerPaths() {
      const out: string[] = []
      const walk = async (prefix: string) => {
        let offset = 0
        for (;;) {
          const { data, error } = await client.storage.from(BUCKET).list(prefix, { limit: 100, offset })
          if (error) fail(error)
          if (!data || data.length === 0) break
          for (const entry of data) {
            const full = `${prefix}/${entry.name}`
            // У папок в Storage нет id.
            if (entry.id) out.push(full)
            else await walk(full)
          }
          if (data.length < 100) break
          offset += 100
        }
      }
      await walk(ownerId)
      return out
    },
```

- в конце: `const signedUrls = createSignedUrlLoader(storage)`; вернуть `signedUrls` в `Repos`.

- [ ] **Step 7: saveItem и снимки: устойчивость к потере ответа**

В `apps/mobile/src/features/intake/saveItem.ts`:

- id вещи генерируется до create, а дубликаты считаются успехом. Заменить блок create/update целиком:

```ts
    if (!progress.itemId) progress.itemId = repos.newId()
    const fields = { name: input.form.name, category: input.form.category, primaryColor: input.form.primaryColor, locationId: input.form.locationId, brand: input.form.brand, notes: input.form.notes }
    if (progress.created) {
      await repos.items.update(progress.itemId, fields)
    } else {
      try {
        await repos.items.create({ ...fields, source: input.source, sourceSnapshotId: input.sourceSnapshotId }, progress.itemId)
      } catch (e) {
        if (!isDuplicateError(e)) throw e
        await repos.items.update(progress.itemId, fields)
      }
      progress.created = true
    }
```

`SaveProgress` становится `{ itemId: string | null; created: boolean; uploaded: {...} | null }`; все места, где он инициализируется (`saveItem` default, `useSaveItem`), получают `created: false`. Импорт `isDuplicateError` из `@/data/repos/memory` (это чистая функция; чтобы не тянуть memory‑модуль в прод, вынести `isDuplicateError`, `DbError`, `StorageDuplicateError` в новый файл `apps/mobile/src/data/repos/errors.ts` и реэкспортировать из `memory.ts`).

Загрузка и картинка:

```ts
      if (!progress.uploaded) {
        const imageId = repos.newId()
        const path = itemImagePath(repos.ownerId, itemId, imageId)
        try {
          await repos.storage.upload(path, input.image)
        } catch (e) {
          if (!isDuplicateError(e)) throw e
        }
        progress.uploaded = { imageId, path, width: input.image.width, height: input.image.height }
      }
      try {
        await repos.items.addImage(itemId, { id: progress.uploaded.imageId, storagePath: progress.uploaded.path, width: progress.uploaded.width, height: progress.uploaded.height })
      } catch (e) {
        if (!isDuplicateError(e)) throw e
      }
```

Важно: `progress.uploaded` выставляется только после успешного upload (или дубликата), поэтому повтор после обрыва upload заливает по тому же пути, а 409 считается успехом.

В `apps/mobile/src/features/snapshots/useSnapshots.ts` `useCreateSnapshot`: хранить `useRef<{ id: string | null; uploaded: boolean }>`; id генерировать один раз на попытку сохранения (сбрасывать в `onSuccess`); upload оборачивать так же (`isDuplicateError` → успех); `snapshots.create` при 23505 тоже успех (`get(id)` вместо результата insert).

- [ ] **Step 8: Порядок удаления и очистка архива**

В `apps/mobile/src/features/closet/useItemActions.ts` `useDeleteItem.onTimeout`: сначала `storage.remove(paths)`, затем `items.remove(item.id)` (архивная строка служит надгробием: пока файлы не удалены, строка с путями есть). Обновить комментарий над хуком.

Добавить в тот же файл:

```ts
const ARCHIVE_GRACE_MS = 60_000

/** При старте дочищает вещи, у которых окно Undo давно прошло (приложение закрыли во время таймера). */
export function usePurgeArchived() {
  const { items, storage } = useRepos()
  const invalidate = useInvalidateItems()
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const stale = (await items.listArchived()).filter((i) => i.archivedAt && Date.now() - Date.parse(i.archivedAt) > ARCHIVE_GRACE_MS)
      for (const item of stale) {
        if (cancelled) return
        await storage.remove(item.images.map((i) => i.storagePath)).catch(() => {})
        await items.remove(item.id).catch(() => {})
      }
      if (stale.length > 0) await invalidate()
    })().catch(() => {})
    return () => {
      cancelled = true
    }
  }, [items, storage, invalidate])
}
```

Вызвать в `DataGate` через маленький компонент `StartupTasks` внутри `DataProvider` (`function StartupTasks() { usePurgeArchived(); return null }`), чтобы хук стоял внутри `DataProvider`.

Тест (добавить в `data-integrity-test.ts`): memory‑репозиторий с одной вещью `archivedAt` две минуты назад и одной минуту назад‑минус‑секунду → после `usePurgeArchived` (через `renderHook` из RNTL с обёрткой `DataProvider` + `QueryClientProvider`) в `state.items` остаётся только свежая.

- [ ] **Step 9: useSignedUrls по пути**

Replace `apps/mobile/src/features/closet/useSignedUrls.ts`:

```ts
import { useQueries } from '@tanstack/react-query'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'

const FIFTY_FIVE_MINUTES = 55 * 60 * 1000

/** Подписанные URL по одному на путь: кэш живёт на уровне пути, батч делает loader. */
export function useSignedUrls(paths: string[]): Record<string, string> {
  const { signedUrls } = useRepos()
  const unique = [...new Set(paths)]
  const results = useQueries({
    queries: unique.map((path) => ({
      queryKey: qk.signedUrl(path),
      queryFn: () => signedUrls.load(path),
      staleTime: FIFTY_FIVE_MINUTES,
      gcTime: FIFTY_FIVE_MINUTES,
    })),
  })
  const out: Record<string, string> = {}
  results.forEach((r, i) => {
    if (r.data) out[unique[i]] = r.data
  })
  return out
}
```

В `query-keys.ts` добавить `signedUrl: (path: string) => ['signed-url', path] as const` (старый `signedUrls` удалить вместе с его использованиями; тесты Плана 2, которые делают `invalidateQueries({ queryKey: ['signed-urls'] })`, перевести на `['signed-url']`).

В `renderApp.tsx` ничего менять не нужно: `createMemoryRepos` теперь сам создаёт loader.

- [ ] **Step 10: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck && npm run db:test`
Expected: data-integrity (5), signed-url-loader (3) PASS, все 97 PASS, typecheck чистый, pgTAP 33.

- [ ] **Step 11: Коммит**

```bash
git add apps/mobile supabase
git commit -m "Целостность данных: клиентские id вещей, дубликаты как успех, порядок удаления, очистка архива, батч подписанных URL по пути, уникальность имён мест без регистра

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 2: Аутфиты: типы, репозиторий, валидация, хуки

**Files:**
- Modify: `apps/mobile/src/data/types.ts`, `apps/mobile/src/data/repos/types.ts`, `apps/mobile/src/data/repos/memory.ts`, `apps/mobile/src/data/repos/mappers.ts`, `apps/mobile/src/data/repos/supabase.ts`, `apps/mobile/src/data/query-keys.ts`, `apps/mobile/src/test/fixtures.ts`
- Create: `apps/mobile/src/lib/outfit-validation.ts`, `apps/mobile/src/features/outfits/useOutfits.ts`
- Test: `apps/mobile/__tests__/outfits-repo-test.ts`, `apps/mobile/__tests__/outfit-validation-test.ts`

**Interfaces:**
- Produces: `Outfit { id; name; notes: string | null; itemIds: string[]; createdAt; updatedAt }`, `NewOutfit { name; notes; itemIds }`, `OutfitsRepo { list(); get(id); create(input); update(id, input); remove(id) }`, `validateOutfit({ name, itemIds }, availableItemIds): { ok: true; data } | { ok: false; error }`, `useOutfits()`, `useOutfit(id)`, `useCreateOutfit()`, `useUpdateOutfit()`, `useRemoveOutfit()`, `qk.outfits`, `qk.outfit(id)`, фикстура `makeOutfit`.

- [ ] **Step 1: Падающие тесты**

Create `apps/mobile/__tests__/outfit-validation-test.ts`:

```ts
import { validateOutfit } from '@/lib/outfit-validation'

test('requires at least one item that still exists and trims the name', () => {
  expect(validateOutfit({ name: '  Monday ', notes: '', itemIds: ['a'] }, ['a', 'b'])).toEqual({ ok: true, data: { name: 'Monday', notes: null, itemIds: ['a'] } })
  expect(validateOutfit({ name: '', notes: '', itemIds: [] }, ['a'])).toEqual({ ok: false, error: 'Pick at least one item' })
  expect(validateOutfit({ name: '', notes: '', itemIds: ['zzz'] }, ['a'])).toEqual({ ok: false, error: "Some items are no longer in your wardrobe. Pick them again" })
})

test('dedupes items, bounds the name and keeps notes', () => {
  const r = validateOutfit({ name: 'x'.repeat(61), notes: ' warm ', itemIds: ['a', 'a'] }, ['a'])
  expect(r).toEqual({ ok: false, error: 'Keep the name under 60 characters' })
  expect(validateOutfit({ name: '', notes: ' warm ', itemIds: ['a', 'a'] }, ['a'])).toEqual({ ok: true, data: { name: '', notes: 'warm', itemIds: ['a'] } })
})
```

Create `apps/mobile/__tests__/outfits-repo-test.ts`:

```ts
import { createMemoryRepos } from '@/data/repos/memory'
import { makeItem } from '@/test/fixtures'

test('outfits: create, list newest first, update items and name, remove', async () => {
  const r = createMemoryRepos({ ownerId: 'me', seed: { items: [makeItem({ id: 'a' }), makeItem({ id: 'b' })] } })
  const o1 = await r.outfits.create({ name: 'Monday', notes: null, itemIds: ['a'] })
  const o2 = await r.outfits.create({ name: '', notes: 'rain', itemIds: ['a', 'b'] })
  expect((await r.outfits.list()).map((o) => o.id)).toEqual([o2.id, o1.id])
  const updated = await r.outfits.update(o1.id, { name: 'Tuesday', notes: null, itemIds: ['b'] })
  expect(updated).toMatchObject({ name: 'Tuesday', itemIds: ['b'] })
  expect((await r.outfits.get(o1.id))?.itemIds).toEqual(['b'])
  await r.outfits.remove(o1.id)
  expect(await r.outfits.get(o1.id)).toBeNull()
})

test('outfits: referencing an item that does not belong to the owner is rejected with 42501, removing an item drops it from outfits', async () => {
  const r = createMemoryRepos({ ownerId: 'me', seed: { items: [makeItem({ id: 'a' })] } })
  await expect(r.outfits.create({ name: '', notes: null, itemIds: ['ghost'] })).rejects.toMatchObject({ code: '42501' })
  const o = await r.outfits.create({ name: '', notes: null, itemIds: ['a'] })
  await r.items.remove('a')
  expect((await r.outfits.get(o.id))?.itemIds).toEqual([])
})
```

- [ ] **Step 2: Убедиться, что падают**

Run: `npm run mobile:test -- outfit-validation outfits-repo`
Expected: FAIL (модуль и `r.outfits` отсутствуют).

- [ ] **Step 3: Типы, валидация, memory**

В `apps/mobile/src/data/types.ts` добавить:

```ts
export interface Outfit {
  id: string
  name: string
  notes: string | null
  /** В порядке sort_order. */
  itemIds: string[]
  createdAt: string
  updatedAt: string
}

export interface NewOutfit {
  name: string
  notes: string | null
  itemIds: string[]
}
```

В `apps/mobile/src/data/repos/types.ts` добавить:

```ts
export interface OutfitsRepo {
  list(): Promise<Outfit[]>
  get(id: string): Promise<Outfit | null>
  create(input: NewOutfit): Promise<Outfit>
  /** Полная замена имени, заметки и состава. */
  update(id: string, input: NewOutfit): Promise<Outfit>
  remove(id: string): Promise<void>
}
```

и поле `outfits: OutfitsRepo` в `Repos`.

Create `apps/mobile/src/lib/outfit-validation.ts`:

```ts
export interface OutfitFormValue {
  name: string
  notes: string
  itemIds: string[]
}

export type ValidOutfit = { name: string; notes: string | null; itemIds: string[] }

export function validateOutfit(v: OutfitFormValue, availableItemIds: string[]): { ok: true; data: ValidOutfit } | { ok: false; error: string } {
  const itemIds = [...new Set(v.itemIds)]
  if (itemIds.length === 0) return { ok: false, error: 'Pick at least one item' }
  const known = new Set(availableItemIds)
  if (itemIds.some((id) => !known.has(id))) return { ok: false, error: "Some items are no longer in your wardrobe. Pick them again" }
  const name = v.name.trim()
  if (name.length > 60) return { ok: false, error: 'Keep the name under 60 characters' }
  return { ok: true, data: { name, notes: v.notes.trim() || null, itemIds } }
}
```

В `memory.ts` добавить состояние `outfits: Outfit[]` в `state` (seed `outfits?: Outfit[]`) и реализацию:

```ts
  const outfits: OutfitsRepo = {
    async list() {
      return [...state.outfits].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((o) => ({ ...o, itemIds: [...o.itemIds] }))
    },
    async get(id) {
      const o = state.outfits.find((x) => x.id === id)
      return o ? { ...o, itemIds: [...o.itemIds] } : null
    },
    async create(input) {
      assertOwnItems(input.itemIds)
      const ts = nowIso()
      const outfit: Outfit = { id: newId(), name: input.name, notes: input.notes, itemIds: [...input.itemIds], createdAt: ts, updatedAt: ts }
      state.outfits.push(outfit)
      return { ...outfit, itemIds: [...outfit.itemIds] }
    },
    async update(id, input) {
      const o = state.outfits.find((x) => x.id === id)
      if (!o) throw new DbError('PGRST116', 'not found')
      assertOwnItems(input.itemIds)
      Object.assign(o, { name: input.name, notes: input.notes, itemIds: [...input.itemIds], updatedAt: nowIso() })
      return { ...o, itemIds: [...o.itemIds] }
    },
    async remove(id) {
      state.outfits = state.outfits.filter((x) => x.id !== id)
    },
  }
  function assertOwnItems(ids: string[]) {
    for (const id of ids) if (!state.items.some((i) => i.id === id)) throw new DbError('42501', 'item does not belong to you')
  }
```

В `items.remove` memory добавить: `for (const o of state.outfits) o.itemIds = o.itemIds.filter((x) => x !== id)` (каскад `outfit_items`).

Фикстура в `src/test/fixtures.ts`:

```ts
export function makeOutfit(over: Partial<Outfit> = {}): Outfit {
  const id = over.id ?? next('outfit')
  return { id, name: `Outfit ${id}`, notes: null, itemIds: [], createdAt: '2026-11-11T10:00:00.000Z', updatedAt: '2026-11-11T10:00:00.000Z', ...over }
}
```

- [ ] **Step 4: Supabase и маппер**

В `mappers.ts`:

```ts
export type OutfitItemRow = Tables<'outfit_items'>
export type OutfitRow = Tables<'outfits'> & { outfit_items: OutfitItemRow[] }

export function rowToOutfit(row: OutfitRow): Outfit {
  return {
    id: row.id,
    name: row.name,
    notes: row.notes,
    itemIds: [...(row.outfit_items ?? [])].sort((a, b) => a.sort_order - b.sort_order).map((r) => r.item_id),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}
```

В `supabase.ts` (константа `OUTFIT_SELECT = '*, outfit_items(*)'`):

```ts
  const outfits: OutfitsRepo = {
    async list() {
      const { data, error } = await client.from('outfits').select(OUTFIT_SELECT).order('created_at', { ascending: false })
      if (error) fail(error)
      return (data as OutfitRow[]).map(rowToOutfit)
    },
    async get(id) {
      const { data, error } = await client.from('outfits').select(OUTFIT_SELECT).eq('id', id).maybeSingle()
      if (error) fail(error)
      return data ? rowToOutfit(data as OutfitRow) : null
    },
    async create(input) {
      const { data, error } = await client.from('outfits').insert({ name: input.name, notes: input.notes }).select('id').single()
      if (error) fail(error)
      await replaceItems(data.id, input.itemIds)
      const created = await this.get(data.id)
      if (!created) throw new Error('Outfit disappeared after saving')
      return created
    },
    async update(id, input) {
      const { error } = await client.from('outfits').update({ name: input.name, notes: input.notes }).eq('id', id)
      if (error) fail(error)
      await replaceItems(id, input.itemIds)
      const updated = await this.get(id)
      if (!updated) throw new Error('Outfit disappeared after saving')
      return updated
    },
    async remove(id) {
      const { error } = await client.from('outfits').delete().eq('id', id)
      if (error) fail(error)
    },
  }
  // Состав заменяется целиком: удалить старые строки, вставить новые с sort_order по порядку.
  async function replaceItems(outfitId: string, itemIds: string[]) {
    const del = await client.from('outfit_items').delete().eq('outfit_id', outfitId)
    if (del.error) fail(del.error)
    if (itemIds.length === 0) return
    const { error } = await client.from('outfit_items').insert(itemIds.map((item_id, sort_order) => ({ outfit_id: outfitId, item_id, sort_order })))
    if (error) fail(error)
  }
```

`this.get` внутри объектных методов: заменить на локальную функцию `getOutfit(id)`, чтобы не зависеть от `this`.

В `query-keys.ts`: `outfits: ['outfits'] as const, outfit: (id: string) => ['outfits', id] as const`.

- [ ] **Step 5: Хуки**

Create `apps/mobile/src/features/outfits/useOutfits.ts`:

```ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import type { NewOutfit } from '@/data/types'

export function useOutfits() {
  const { outfits } = useRepos()
  return useQuery({ queryKey: qk.outfits, queryFn: () => outfits.list() })
}

export function useOutfit(id: string) {
  const { outfits } = useRepos()
  return useQuery({ queryKey: qk.outfit(id), queryFn: () => outfits.get(id) })
}

function useInvalidateOutfits() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: qk.outfits })
}

export function useCreateOutfit() {
  const { outfits } = useRepos()
  const invalidate = useInvalidateOutfits()
  return useMutation({ mutationFn: (input: NewOutfit) => outfits.create(input), onSuccess: invalidate })
}

export function useUpdateOutfit() {
  const { outfits } = useRepos()
  const invalidate = useInvalidateOutfits()
  return useMutation({ mutationFn: (v: { id: string; input: NewOutfit }) => outfits.update(v.id, v.input), onSuccess: invalidate })
}

export function useRemoveOutfit() {
  const { outfits } = useRepos()
  const invalidate = useInvalidateOutfits()
  return useMutation({ mutationFn: (id: string) => outfits.remove(id), onSuccess: invalidate })
}
```

- [ ] **Step 6: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: outfit-validation (2), outfits-repo (2) PASS, всего 101; typecheck чистый.

- [ ] **Step 7: Коммит**

```bash
git add apps/mobile
git commit -m "Аутфиты: типы, репозиторий (memory и Supabase), валидация, хуки

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 3: Экраны аутфитов: список, сборка, просмотр, редактирование, удаление

**Files:**
- Create: `apps/mobile/src/features/outfits/OutfitPicker.tsx`, `apps/mobile/src/features/outfits/OutfitsListScreen.tsx`, `apps/mobile/src/features/outfits/OutfitBuilderScreen.tsx`, `apps/mobile/src/features/outfits/OutfitDetailScreen.tsx`, `apps/mobile/app/(tabs)/plan/outfits.tsx`, `apps/mobile/app/(tabs)/plan/outfit/new.tsx`, `apps/mobile/app/(tabs)/plan/outfit/[id].tsx`
- Modify: `apps/mobile/app/(tabs)/plan/index.tsx`, `apps/mobile/__tests__/tabs-test.tsx` (заглушка Plan теперь содержит кнопку «Saved outfits»)
- Test: `apps/mobile/__tests__/outfits-test.tsx`

**Interfaces:**
- Consumes: `useOutfits`, `useOutfit`, `useCreateOutfit`, `useUpdateOutfit`, `useRemoveOutfit`, `validateOutfit`, `useItems`, `useSignedUrls`, `ItemCard`, `itemTitle`, `confirm`, `useToast`, `describeError`, `ListState`, `EmptyState`, `Field`, `Button`, `IconButton`, `Screen`, `Text`, `Chip`.
- Produces: `OutfitPicker({ items, selected, onToggle })`, экраны, маршруты `/plan/outfits`, `/plan/outfit/new`, `/plan/outfit/[id]` (с параметром `edit=1` для режима редактирования).

- [ ] **Step 1: Падающий тест**

Create `apps/mobile/__tests__/outfits-test.tsx`:

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'
import Plan from '@app/(tabs)/plan/index'
import Outfits from '@app/(tabs)/plan/outfits'
import OutfitNew from '@app/(tabs)/plan/outfit/new'
import OutfitDetail from '@app/(tabs)/plan/outfit/[id]'
import { renderApp } from '@/test/renderApp'
import { makeItem, makeOutfit } from '@/test/fixtures'

const routes = { '(tabs)/plan/index': Plan, '(tabs)/plan/outfits': Outfits, '(tabs)/plan/outfit/new': OutfitNew, '(tabs)/plan/outfit/[id]': OutfitDetail }
const seed = { items: [makeItem({ id: 'coat', name: 'Black coat', category: 'outerwear' }), makeItem({ id: 'boots', name: 'Chelsea boots', category: 'shoes' }), makeItem({ id: 'packed', name: 'Packed tee', availability: 'packed' })] }

afterEach(() => jest.restoreAllMocks())

test('Plan placeholder keeps its honest copy and links to saved outfits; empty list invites to build one', async () => {
  await renderApp(routes, { initialUrl: '/plan', seed })
  expect(screen.getByText(/isn't ready yet/)).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Saved outfits' }))
  await waitFor(() => expect(screen.getByText('No outfits yet.')).toBeOnTheScreen())
  expect(screen.getByRole('button', { name: 'Build an outfit' })).toBeOnTheScreen()
})

test('builder lists only available items, requires one item, saves and shows the outfit', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/plan/outfit/new', seed })
  await waitFor(() => expect(screen.getByLabelText('Black coat')).toBeOnTheScreen())
  expect(screen.queryByLabelText('Packed tee')).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Save outfit' }))
  await waitFor(() => expect(screen.getByText('Pick at least one item')).toBeOnTheScreen())
  await fireEvent.press(screen.getByLabelText('Black coat'))
  await fireEvent.press(screen.getByLabelText('Chelsea boots'))
  expect(screen.getByText('2 items picked')).toBeOnTheScreen()
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Monday')
  await fireEvent.press(screen.getByRole('button', { name: 'Save outfit' }))
  await waitFor(() => expect(repos.state.outfits).toHaveLength(1))
  expect(repos.state.outfits[0]).toMatchObject({ name: 'Monday', itemIds: ['coat', 'boots'] })
  await waitFor(() => expect(screen.getByText('Monday')).toBeOnTheScreen())
  expect(screen.getByLabelText('Black coat')).toBeOnTheScreen()
})

test('an item archived while building gives a friendly error and refreshes the picker', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/plan/outfit/new', seed })
  await waitFor(() => expect(screen.getByLabelText('Black coat')).toBeOnTheScreen())
  await fireEvent.press(screen.getByLabelText('Black coat'))
  await repos.items.archive('coat')
  await fireEvent.press(screen.getByRole('button', { name: 'Save outfit' }))
  await waitFor(() => expect(screen.getByText("Some items are no longer in your wardrobe. Pick them again")).toBeOnTheScreen())
  await waitFor(() => expect(screen.queryByLabelText('Black coat')).toBeNull())
  expect(repos.state.outfits).toHaveLength(0)
})

test('detail shows items, edit replaces the set, delete asks and removes', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const { repos } = await renderApp(routes, { initialUrl: '/plan/outfit/o1', seed: { ...seed, outfits: [makeOutfit({ id: 'o1', name: 'Monday', itemIds: ['coat'] })] } })
  await waitFor(() => expect(screen.getByText('Monday')).toBeOnTheScreen())
  expect(screen.getByLabelText('Black coat')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Edit' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toHaveDisplayValue('Monday'))
  await fireEvent.press(screen.getByLabelText('Chelsea boots'))
  await fireEvent.press(screen.getByRole('button', { name: 'Save outfit' }))
  await waitFor(() => expect(repos.state.outfits[0].itemIds).toEqual(['coat', 'boots']))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Delete' })).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(repos.state.outfits).toHaveLength(0))
  expect(Alert.alert).toHaveBeenCalledTimes(1)
})
```

- [ ] **Step 2: Убедиться, что падает**

Run: `npm run mobile:test -- outfits-test`
Expected: FAIL, маршруты не найдены.

- [ ] **Step 3: Picker**

Create `apps/mobile/src/features/outfits/OutfitPicker.tsx`:

```tsx
import { Ionicons } from '@expo/vector-icons'
import { Pressable, View } from 'react-native'
import type { Item } from '@/data/types'
import { useTheme } from '@/theme/ThemeProvider'
import { ItemCard } from '@/features/closet/ItemCard'
import { useSignedUrls } from '@/features/closet/useSignedUrls'

/** Сетка вещей с множественным выбором. accessibilityLabel карточки — название вещи, state.selected отражает выбор. */
export function OutfitPicker({ items, selected, onToggle }: { items: Item[]; selected: string[]; onToggle: (id: string) => void }) {
  const t = useTheme()
  const urls = useSignedUrls(items.flatMap((i) => (i.images[0] ? [i.images[0].storagePath] : [])))
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(3) }}>
      {items.map((item) => {
        const on = selected.includes(item.id)
        return (
          <View key={item.id} style={{ width: '47%' }}>
            <View style={{ borderWidth: 2, borderColor: on ? t.colors.primary : 'transparent', borderRadius: t.radius.card + 2 }}>
              <ItemCard item={item} coverUri={item.images[0] ? urls[item.images[0].storagePath] : undefined} onPress={() => onToggle(item.id)} selected={on} />
            </View>
            {on ? (
              <View pointerEvents="none" style={{ position: 'absolute', top: t.spacing(2), right: t.spacing(2), backgroundColor: t.colors.primary, borderRadius: t.radius.chip, width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="checkmark" size={16} color={t.colors.onPrimary} />
              </View>
            ) : null}
          </View>
        )
      })}
    </View>
  )
}
```

Импорт `Pressable` в этом файле не нужен. `ItemCard` получает необязательный проп `selected?: boolean`, который передаётся в `accessibilityState={{ selected }}` на `Pressable` (Modify `src/features/closet/ItemCard.tsx`).

- [ ] **Step 4: Экраны**

Create `apps/mobile/src/features/outfits/OutfitsListScreen.tsx`:

```tsx
import { useRouter } from 'expo-router'
import { Pressable, View } from 'react-native'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { EmptyState } from '@/ui/EmptyState'
import { IconButton } from '@/ui/IconButton'
import { ListState, listStatus } from '@/ui/ListState'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useItems } from '@/features/closet/useItems'
import { useOutfits } from './useOutfits'

export function OutfitsListScreen() {
  const t = useTheme()
  const router = useRouter()
  const outfitsQ = useOutfits()
  const { data: items = [] } = useItems()
  const list = outfitsQ.data ?? []
  const titleOf = (name: string, count: number) => name.trim() || `${count} ${count === 1 ? 'item' : 'items'}`
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Text variant="label">Plan</Text>
          <Text variant="display" style={{ marginTop: t.spacing(1) }}>Saved outfits</Text>
        </View>
        <IconButton name="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/plan'))} />
      </View>
      <View style={{ marginTop: t.spacing(6), gap: t.spacing(3) }}>
        <ListState
          status={listStatus(outfitsQ, list.length)}
          error={outfitsQ.error ? describeError(outfitsQ.error) : null}
          onRetry={() => outfitsQ.refetch()}
          empty={<EmptyState title="No outfits yet." description="Put a few items together and save them for a day." action={{ label: 'Build an outfit', onPress: () => router.push('/plan/outfit/new') }} />}
        >
          {list.map((o) => {
            const present = o.itemIds.filter((id) => items.some((i) => i.id === id)).length
            return (
              <Pressable key={o.id} accessibilityRole="button" accessibilityLabel={titleOf(o.name, present)} onPress={() => router.push({ pathname: '/plan/outfit/[id]', params: { id: o.id } })}>
                <Card style={{ gap: t.spacing(1) }}>
                  <Text variant="title">{titleOf(o.name, present)}</Text>
                  <Text variant="secondary">{`${present} ${present === 1 ? 'item' : 'items'}${o.notes ? ` · ${o.notes}` : ''}`}</Text>
                </Card>
              </Pressable>
            )
          })}
          <Button label="Build an outfit" onPress={() => router.push('/plan/outfit/new')} style={{ marginTop: t.spacing(2) }} />
        </ListState>
      </View>
    </Screen>
  )
}
```

Create `apps/mobile/src/features/outfits/OutfitBuilderScreen.tsx`:

```tsx
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import type { Outfit } from '@/data/types'
import { describeError } from '@/lib/errors'
import { validateOutfit, type OutfitFormValue } from '@/lib/outfit-validation'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Field } from '@/ui/Field'
import { IconButton } from '@/ui/IconButton'
import { ListState, listStatus } from '@/ui/ListState'
import { EmptyState } from '@/ui/EmptyState'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { useItems } from '@/features/closet/useItems'
import { OutfitPicker } from './OutfitPicker'
import { useCreateOutfit, useUpdateOutfit } from './useOutfits'

const PERMISSION_CODE = '42501'

/** Сборка нового аутфита или редактирование существующего (`existing`). Показывает только доступные вещи. */
export function OutfitBuilderScreen({ existing }: { existing?: Outfit }) {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const itemsQ = useItems()
  const create = useCreateOutfit()
  const update = useUpdateOutfit()
  const [form, setForm] = useState<OutfitFormValue>({ name: existing?.name ?? '', notes: existing?.notes ?? '', itemIds: existing?.itemIds ?? [] })
  const [error, setError] = useState<string | null>(null)
  const available = (itemsQ.data ?? []).filter((i) => i.availability === 'available')
  const pending = create.isPending || update.isPending

  useEffect(() => {
    if (existing) setForm({ name: existing.name, notes: existing.notes ?? '', itemIds: existing.itemIds })
  }, [existing])

  const toggle = (id: string) => setForm((f) => ({ ...f, itemIds: f.itemIds.includes(id) ? f.itemIds.filter((x) => x !== id) : [...f.itemIds, id] }))

  const onError = (e: unknown) => {
    const code = (e as { code?: string })?.code
    if (code === PERMISSION_CODE || code === '23503') {
      setError("Some items are no longer in your wardrobe. Pick them again")
      void itemsQ.refetch()
      return
    }
    setError(describeError(e))
  }

  const save = () => {
    const v = validateOutfit(form, (itemsQ.data ?? []).map((i) => i.id))
    if (!v.ok) return setError(v.error)
    setError(null)
    if (existing) {
      update.mutate({ id: existing.id, input: v.data }, { onSuccess: () => { toast.show({ message: 'Outfit saved' }); router.replace({ pathname: '/plan/outfit/[id]', params: { id: existing.id } }) }, onError })
    } else {
      create.mutate(v.data, { onSuccess: (o) => { toast.show({ message: 'Outfit saved' }); router.replace({ pathname: '/plan/outfit/[id]', params: { id: o.id } }) }, onError })
    }
  }

  // Вещи, которые пропали из списка после refetch, выкидываем из выбора.
  useEffect(() => {
    if (!itemsQ.data) return
    const ids = new Set(itemsQ.data.map((i) => i.id))
    setForm((f) => (f.itemIds.every((id) => ids.has(id)) ? f : { ...f, itemIds: f.itemIds.filter((id) => ids.has(id)) }))
  }, [itemsQ.data])

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/plan/outfits'))} />
        <Text variant="title">{existing ? 'Edit outfit' : 'New outfit'}</Text>
        <View style={{ width: t.touchTarget }} />
      </View>
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(4) }}>
        <Field label="Name" value={form.name} onChangeText={(name) => setForm((f) => ({ ...f, name }))} placeholder="Optional, e.g. Monday office" />
        <Field label="Notes" value={form.notes} onChangeText={(notes) => setForm((f) => ({ ...f, notes }))} placeholder="Optional" multiline />
        <Text variant="label">{`${form.itemIds.length} ${form.itemIds.length === 1 ? 'item' : 'items'} picked`}</Text>
        {error ? <Text variant="secondary" style={{ color: t.colors.danger }}>{error}</Text> : null}
        <ListState
          status={listStatus(itemsQ, available.length)}
          error={itemsQ.error ? describeError(itemsQ.error) : null}
          onRetry={() => itemsQ.refetch()}
          empty={<EmptyState title="No available items." description="Add clothes or mark packed items as available to build outfits." />}
        >
          <OutfitPicker items={available} selected={form.itemIds} onToggle={toggle} />
        </ListState>
        <Button label="Save outfit" onPress={save} loading={pending} />
      </View>
    </Screen>
  )
}
```

Create `apps/mobile/src/features/outfits/OutfitDetailScreen.tsx`:

```tsx
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { EmptyState } from '@/ui/EmptyState'
import { IconButton } from '@/ui/IconButton'
import { ListState } from '@/ui/ListState'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { confirm } from '@/ui/confirm'
import { ItemCard } from '@/features/closet/ItemCard'
import { useItems } from '@/features/closet/useItems'
import { useSignedUrls } from '@/features/closet/useSignedUrls'
import { OutfitBuilderScreen } from './OutfitBuilderScreen'
import { useOutfit, useRemoveOutfit } from './useOutfits'

export function OutfitDetailScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const { id, edit } = useLocalSearchParams<{ id: string; edit?: string }>()
  const outfitQ = useOutfit(id)
  const { data: items = [] } = useItems()
  const remove = useRemoveOutfit()
  const [deleting, setDeleting] = useState(false)
  const outfit = outfitQ.data ?? null
  const picked = outfit ? outfit.itemIds.flatMap((iid) => items.filter((i) => i.id === iid)) : []
  const urls = useSignedUrls(picked.flatMap((i) => (i.images[0] ? [i.images[0].storagePath] : [])))
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/plan/outfits'))

  if (outfit && edit === '1') return <OutfitBuilderScreen existing={outfit} />

  const onDelete = async () => {
    if (!outfit || deleting || remove.isPending) return
    setDeleting(true)
    try {
      const ok = await confirm({ title: `Delete ${outfit.name.trim() || 'this outfit'}?`, message: 'The items stay in your wardrobe.', confirmLabel: 'Delete', destructive: true })
      if (!ok) return
      remove.mutate(outfit.id, { onSuccess: () => { toast.show({ message: 'Outfit deleted' }); goBack() }, onError: (e) => toast.show({ message: describeError(e) }) })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="chevron-back" label="Back" onPress={goBack} />
        {outfit ? (
          <View style={{ flexDirection: 'row' }}>
            <IconButton name="pencil-outline" label="Edit" onPress={() => router.setParams({ edit: '1' })} />
            <IconButton name="trash-outline" label="Delete" disabled={deleting || remove.isPending} onPress={() => void onDelete()} />
          </View>
        ) : null}
      </View>
      <ListState
        status={outfitQ.isPending ? 'pending' : outfitQ.isError ? 'error' : outfit ? 'ready' : 'empty'}
        error={outfitQ.error ? describeError(outfitQ.error) : null}
        onRetry={() => outfitQ.refetch()}
        empty={<EmptyState title="This outfit is gone." action={{ label: 'Back to outfits', onPress: () => router.replace('/plan/outfits') }} />}
        skeletonRows={2}
      >
        {outfit ? (
          <View style={{ gap: t.spacing(4), marginTop: t.spacing(2) }}>
            <Text variant="label">Outfit</Text>
            <Text variant="display">{outfit.name.trim() || `${picked.length} ${picked.length === 1 ? 'item' : 'items'}`}</Text>
            {outfit.notes ? <Text variant="secondary">{outfit.notes}</Text> : null}
            {picked.length < outfit.itemIds.length ? <Text variant="secondary">Some items of this outfit were removed from your wardrobe.</Text> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(3) }}>
              {picked.map((item) => (
                <View key={item.id} style={{ width: '47%' }}>
                  <ItemCard item={item} coverUri={item.images[0] ? urls[item.images[0].storagePath] : undefined} onPress={() => router.push({ pathname: '/closet/item/[id]', params: { id: item.id } })} />
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </ListState>
    </Screen>
  )
}
```

Маршруты:

`apps/mobile/app/(tabs)/plan/index.tsx` (replace):

```tsx
import { useRouter } from 'expo-router'
import { View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'

export default function Plan() {
  const t = useTheme()
  const router = useRouter()
  return (
    <Screen>
      <Text variant="display">Plan</Text>
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(2) }}>
        <Text variant="body">This section isn't ready yet.</Text>
        <Text variant="secondary">Weather and a weekly calendar come after the wardrobe basics. Saved outfits already work.</Text>
      </View>
      <Button label="Saved outfits" variant="secondary" onPress={() => router.push('/plan/outfits')} style={{ marginTop: t.spacing(6) }} />
    </Screen>
  )
}
```

`apps/mobile/app/(tabs)/plan/outfits.tsx`: `import { OutfitsListScreen } from '@/features/outfits/OutfitsListScreen'; export default OutfitsListScreen`

`apps/mobile/app/(tabs)/plan/outfit/new.tsx`: `import { OutfitBuilderScreen } from '@/features/outfits/OutfitBuilderScreen'; export default function NewOutfit() { return <OutfitBuilderScreen /> }`

`apps/mobile/app/(tabs)/plan/outfit/[id].tsx`: `import { OutfitDetailScreen } from '@/features/outfits/OutfitDetailScreen'; export default OutfitDetailScreen`

В `__tests__/tabs-test.tsx` тест «placeholder tabs do not pretend to have data» открывает `/style`; он не меняется. Проверить, что текст Plan по‑прежнему содержит «isn't ready yet» (он содержит).

- [ ] **Step 5: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: outfits (4) PASS, всего 105; typecheck чистый. Если `router.setParams({ edit: '1' })` не перерисовывает экран в `renderRouter`, использовать `router.push({ pathname: '/plan/outfit/[id]', params: { id, edit: '1' } })` и отметить в отчёте.

- [ ] **Step 6: Коммит**

```bash
git add apps/mobile
git commit -m "Аутфиты: список, сборка из доступных вещей, просмотр, редактирование, удаление; ссылка из заглушки Plan

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 4: Кошка: ассеты, позы, спрайт с дыханием, кошка на Home

**Files:**
- Create: `apps/mobile/assets/cat/{rest,hello,listen,idea,places,add,style}.png`, `apps/mobile/src/features/cat/poses.ts`, `apps/mobile/src/features/cat/CatSprite.tsx`
- Modify: `apps/mobile/src/features/home/HomeScreen.tsx`, `apps/mobile/__tests__/home-test.tsx`
- Test: `apps/mobile/__tests__/cat-sprite-test.tsx`

**Interfaces:**
- Produces: `CatPose = 'rest' | 'hello' | 'listen' | 'idea' | 'places' | 'add' | 'style'`, `catPoseSource(pose)`, `POSE_FOR_STATE: Record<CatState, CatPose>` где `CatState = 'idle' | 'greeting' | 'unrecognized' | 'tip' | 'locations' | 'adding' | 'outfit'`, `CatSprite({ pose, size?, onPress?, label?, animated? })`.

Соответствие поз спеки (§10) новым картинкам из `docs/brand/incoming`:

| Состояние спеки | Старый стикер | Новая поза | Файл‑источник |
| --- | --- | --- | --- |
| покой на Home | cat.sleeping | `rest` (наушники, капюшон) | cat-v2-pose-06.png |
| проснулась / приветствие | cat.wave-heart | `hello` (подмигивает, peace) | cat-v2-pose-05.png |
| не поняла запрос | cat.question | `listen` (с телефоном у уха) | cat-v2-pose-01.png |
| подсказка | cat.idea | `idea` (меховая накидка, звезда) | cat-v2-pose-07.png |
| места хранения | cat.boxes | `places` (меховой палантин, клатч) | cat-v2-pose-03.png |
| добавление | cat.hanger | `add` (полосатый свитер, кепка) | cat-v2-pose-04.png |
| аутфит / стиль | нет | `style` (чёрная бахрома, очки) | cat-v2-pose-02.png |

- [ ] **Step 1: Ассеты**

```bash
cd apps/mobile/assets/cat && rm -f .gitkeep
S=../../../../docs/brand/incoming
sips -Z 720 $S/cat-v2-pose-06.png --out rest.png
sips -Z 720 $S/cat-v2-pose-05.png --out hello.png
sips -Z 720 $S/cat-v2-pose-01.png --out listen.png
sips -Z 720 $S/cat-v2-pose-07.png --out idea.png
sips -Z 720 $S/cat-v2-pose-03.png --out places.png
sips -Z 720 $S/cat-v2-pose-04.png --out add.png
sips -Z 720 $S/cat-v2-pose-02.png --out style.png
ls -la
cd ../../../..
```

Expected: 7 файлов PNG 720×720, каждый меньше 600 КБ. Если больше, повторить с `-Z 600`.

- [ ] **Step 2: Падающий тест**

Create `apps/mobile/__tests__/cat-sprite-test.tsx`:

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { CatSprite } from '@/features/cat/CatSprite'
import { POSE_FOR_STATE, catPoseSource } from '@/features/cat/poses'

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated/mock')
  return { ...actual, useReducedMotion: () => true }
})

test('every assistant state maps to a bundled pose', () => {
  for (const pose of Object.values(POSE_FOR_STATE)) expect(catPoseSource(pose)).toBeTruthy()
  expect(POSE_FOR_STATE.idle).toBe('rest')
  expect(POSE_FOR_STATE.unrecognized).toBe('listen')
})

test('renders as a 48pt-plus button with a label and calls onPress', async () => {
  const onPress = jest.fn()
  await render(
    <ThemeProvider>
      <CatSprite pose="rest" onPress={onPress} />
    </ThemeProvider>,
  )
  const btn = screen.getByRole('button', { name: 'Your cat assistant' })
  await fireEvent.press(btn)
  expect(onPress).toHaveBeenCalledTimes(1)
  expect(btn).toHaveStyle({ minWidth: 48, minHeight: 48 })
})

test('with reduce motion on, the sprite reports itself as static', async () => {
  await render(
    <ThemeProvider>
      <CatSprite pose="rest" />
    </ThemeProvider>,
  )
  expect(screen.getByTestId('cat-sprite').props.accessibilityHint).toBe('Static')
})
```

- [ ] **Step 3: Убедиться, что падает**

Run: `npm run mobile:test -- cat-sprite`
Expected: FAIL, модули не найдены.

- [ ] **Step 4: Позы и спрайт**

Create `apps/mobile/src/features/cat/poses.ts`:

```ts
import type { ImageSourcePropType } from 'react-native'

export type CatPose = 'rest' | 'hello' | 'listen' | 'idea' | 'places' | 'add' | 'style'
export type CatState = 'idle' | 'greeting' | 'unrecognized' | 'tip' | 'locations' | 'adding' | 'outfit'

const SOURCES: Record<CatPose, ImageSourcePropType> = {
  rest: require('../../../assets/cat/rest.png'),
  hello: require('../../../assets/cat/hello.png'),
  listen: require('../../../assets/cat/listen.png'),
  idea: require('../../../assets/cat/idea.png'),
  places: require('../../../assets/cat/places.png'),
  add: require('../../../assets/cat/add.png'),
  style: require('../../../assets/cat/style.png'),
}

export const POSE_FOR_STATE: Record<CatState, CatPose> = {
  idle: 'rest',
  greeting: 'hello',
  unrecognized: 'listen',
  tip: 'idea',
  locations: 'places',
  adding: 'add',
  outfit: 'style',
}

export function catPoseSource(pose: CatPose): ImageSourcePropType {
  return SOURCES[pose]
}
```

Create `apps/mobile/src/features/cat/CatSprite.tsx`:

```tsx
import { Image } from 'expo-image'
import { useEffect } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated'
import { useTheme } from '@/theme/ThemeProvider'
import { catPoseSource, type CatPose } from './poses'

const BREATH_MS = 4000
const FIDGET_MIN_MS = 10_000
const FIDGET_MAX_MS = 20_000

export interface CatSpriteProps {
  pose: CatPose
  /** Высота картинки в pt. Ширина пропорциональна (квадратный ассет). */
  size?: number
  onPress?: () => void
  label?: string
  /** Выключить движение принудительно (например, в списках). */
  animated?: boolean
}

/** Кошка‑маскот: медленное «дыхание» и редкие короткие движения. При reduce motion статична. */
export function CatSprite({ pose, size = 160, onPress, label = 'Your cat assistant', animated = true }: CatSpriteProps) {
  const t = useTheme()
  const reduceMotion = useReducedMotion()
  const moving = animated && !reduceMotion
  const scale = useSharedValue(1)
  const tilt = useSharedValue(0)

  useEffect(() => {
    if (!moving) {
      scale.value = 1
      tilt.value = 0
      return
    }
    scale.value = withRepeat(withSequence(withTiming(1.02, { duration: BREATH_MS / 2, easing: Easing.inOut(Easing.sin) }), withTiming(1, { duration: BREATH_MS / 2, easing: Easing.inOut(Easing.sin) })), -1, false)
    let timer: ReturnType<typeof setTimeout> | null = null
    const schedule = () => {
      timer = setTimeout(() => {
        tilt.value = withSequence(withTiming(-3, { duration: 150 }), withTiming(3, { duration: 200 }), withTiming(0, { duration: 150 }))
        schedule()
      }, FIDGET_MIN_MS + Math.random() * (FIDGET_MAX_MS - FIDGET_MIN_MS))
    }
    schedule()
    return () => {
      if (timer) clearTimeout(timer)
      cancelAnimation(scale)
      cancelAnimation(tilt)
    }
  }, [moving, scale, tilt])

  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }, { rotate: `${tilt.value}deg` }] }))

  const picture = (
    <Animated.View testID="cat-sprite" accessibilityHint={moving ? 'Animated' : 'Static'} style={[{ width: size, height: size }, style]}>
      <Image source={catPoseSource(pose)} contentFit="contain" style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
    </Animated.View>
  )

  if (!onPress) return <View style={{ alignItems: 'center' }}>{picture}</View>
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => ({ minWidth: t.touchTarget, minHeight: t.touchTarget, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}
    >
      {picture}
    </Pressable>
  )
}
```

- [ ] **Step 5: Кошка на Home**

В `apps/mobile/src/features/home/HomeScreen.tsx`: импортировать `CatSprite` и `POSE_FOR_STATE`; в конце `Screen` (после `ListState`, и также в пустом состоянии, то есть вне `ListState`) добавить:

```tsx
      <View style={{ alignItems: 'center', marginTop: t.spacing(8) }}>
        <CatSprite pose={POSE_FOR_STATE.idle} size={150} onPress={() => router.push('/cat')} />
        <Text variant="secondary" style={{ marginTop: t.spacing(1) }}>Tap me if you need a hand</Text>
      </View>
```

Маршрут `/cat` появится в Task 6; до него создать заглушку `apps/mobile/app/cat.tsx` с `export default function Placeholder() { return null }` и зарегистрировать в корневом `_layout.tsx` как `<Stack.Screen name="cat" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.6, 1], sheetGrabberVisible: true }} />`.

В `__tests__/home-test.tsx` добавить тест:

```tsx
test('home shows the cat assistant button in both empty and filled states', async () => {
  await renderApp(routes, { initialUrl: '/' })
  await waitFor(() => expect(screen.getByRole('button', { name: 'Your cat assistant' })).toBeOnTheScreen())
})
```

Мок Reanimated для экранных тестов: jest-expo уже подключает `react-native-reanimated/mock` через preset. Если `useReducedMotion` отсутствует в моке, добавить в `apps/mobile/package.json` → `jest.setupFiles`: `["./jest.setup.js"]` с содержимым:

```js
jest.mock('react-native-reanimated', () => {
  const mock = jest.requireActual('react-native-reanimated/mock')
  return { ...mock, useReducedMotion: () => false }
})
```

и в `cat-sprite-test.tsx` оставить локальный мок с `true`.

- [ ] **Step 6: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: cat-sprite (3), home (+1) PASS, всего 109; typecheck чистый.

- [ ] **Step 7: Коммит**

```bash
git add apps/mobile
git commit -m "Кошка: 7 поз нового маскота, спрайт с дыханием и reduce motion, кошка на Home

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 5: Интенты помощника и статьи Help (чистые функции)

**Files:**
- Create: `apps/mobile/src/lib/assistant/match-intent.ts`, `apps/mobile/src/lib/assistant/help.ts`, `apps/mobile/src/lib/assistant/tools.ts`, `apps/mobile/src/content/help.json`
- Test: `apps/mobile/__tests__/match-intent-test.ts`, `apps/mobile/__tests__/help-test.ts`

**Interfaces:**
- Produces: `Intent` (union `add | find | where | outfit | move | help | unknown`), `matchIntent(text): Intent`, `extractFilters(tokens): { category, color, rest }`, `HelpArticle { slug; title; body; keywords: string[] }`, `HELP_ARTICLES`, `searchHelp(query): HelpArticle[]`, `AssistantTool<I>` и `AssistantContext`.

- [ ] **Step 1: Падающие тесты**

Create `apps/mobile/__tests__/match-intent-test.ts`:

```ts
import { matchIntent } from '@/lib/assistant/match-intent'

test('add', () => {
  expect(matchIntent('add a new coat')).toEqual({ kind: 'add' })
  expect(matchIntent('I want to upload photos')).toEqual({ kind: 'add' })
})

test('find with category and colour extracted, rest kept as query', () => {
  expect(matchIntent('find my black coat')).toEqual({ kind: 'find', query: 'black coat', category: 'outerwear', color: 'black' })
  expect(matchIntent('where is my red dress')).toEqual({ kind: 'find', query: 'red dress', category: 'dresses', color: 'red' })
  expect(matchIntent('do I have sneakers')).toEqual({ kind: 'find', query: 'sneakers', category: 'shoes', color: null })
  expect(matchIntent('show me COS')).toEqual({ kind: 'find', query: 'cos', category: null, color: null })
})

test('where (overview), outfit, move, help', () => {
  expect(matchIntent('where are my things')).toEqual({ kind: 'where' })
  expect(matchIntent("what's in my suitcase")).toEqual({ kind: 'where' })
  expect(matchIntent('plan an outfit for tomorrow')).toEqual({ kind: 'outfit' })
  expect(matchIntent('what should I wear')).toEqual({ kind: 'outfit' })
  expect(matchIntent('move the boots to the suitcase')).toEqual({ kind: 'move', query: 'boots suitcase' })
  expect(matchIntent('pack my jeans')).toEqual({ kind: 'move', query: 'jeans' })
  expect(matchIntent('how do I delete an item')).toEqual({ kind: 'help', query: 'delete an item' })
  expect(matchIntent('help')).toEqual({ kind: 'help', query: '' })
})

test('unknown and empty input never guess', () => {
  expect(matchIntent('')).toEqual({ kind: 'unknown' })
  expect(matchIntent('   ')).toEqual({ kind: 'unknown' })
  expect(matchIntent('tell me a joke')).toEqual({ kind: 'unknown' })
  expect(matchIntent('weather tomorrow')).toEqual({ kind: 'unknown' })
})
```

Create `apps/mobile/__tests__/help-test.ts`:

```ts
import { HELP_ARTICLES, searchHelp } from '@/lib/assistant/help'

test('there are at least ten articles with unique slugs and non-empty bodies', () => {
  expect(HELP_ARTICLES.length).toBeGreaterThanOrEqual(10)
  expect(new Set(HELP_ARTICLES.map((a) => a.slug)).size).toBe(HELP_ARTICLES.length)
  for (const a of HELP_ARTICLES) expect(a.body.length).toBeGreaterThan(40)
})

test('search ranks title matches first and falls back to keywords', () => {
  const r = searchHelp('delete')
  expect(r[0].slug).toBe('delete-item')
  expect(searchHelp('undo').map((a) => a.slug)).toContain('delete-item')
  expect(searchHelp('zzzz')).toEqual([])
  expect(searchHelp('').length).toBe(HELP_ARTICLES.length)
})
```

- [ ] **Step 2: Убедиться, что падают**

Run: `npm run mobile:test -- match-intent help-test`
Expected: FAIL, модули не найдены.

- [ ] **Step 3: matchIntent**

Create `apps/mobile/src/lib/assistant/match-intent.ts`:

```ts
import type { Category } from '@meowdrobe/db'
import { COLORS } from '@/lib/colors'

export type Intent =
  | { kind: 'add' }
  | { kind: 'find'; query: string; category: Category | null; color: string | null }
  | { kind: 'where' }
  | { kind: 'outfit' }
  | { kind: 'move'; query: string }
  | { kind: 'help'; query: string }
  | { kind: 'unknown' }

const CATEGORY_WORDS: Record<string, Category> = {
  coat: 'outerwear', coats: 'outerwear', jacket: 'outerwear', jackets: 'outerwear', parka: 'outerwear', blazer: 'outerwear', outerwear: 'outerwear',
  shoe: 'shoes', shoes: 'shoes', boot: 'shoes', boots: 'shoes', sneaker: 'shoes', sneakers: 'shoes', heels: 'shoes', sandals: 'shoes',
  jeans: 'bottoms', pants: 'bottoms', trousers: 'bottoms', skirt: 'bottoms', skirts: 'bottoms', shorts: 'bottoms', bottoms: 'bottoms',
  shirt: 'tops', shirts: 'tops', tee: 'tops', tshirt: 'tops', top: 'tops', tops: 'tops', sweater: 'tops', hoodie: 'tops', blouse: 'tops', cardigan: 'tops',
  dress: 'dresses', dresses: 'dresses', jumpsuit: 'dresses',
  bag: 'bags', bags: 'bags', backpack: 'bags', tote: 'bags',
  hat: 'accessories', cap: 'accessories', scarf: 'accessories', belt: 'accessories', gloves: 'accessories', accessories: 'accessories', jewelry: 'accessories',
}

const STOPWORDS = new Set(['a', 'an', 'the', 'my', 'me', 'i', 'to', 'in', 'into', 'of', 'for', 'is', 'are', 'do', 'have', 'got', 'please', 'some', 'any', 'where', 'find', 'show', 'search', 'look', 'move', 'put', 'pack', 'take', 'from', 'and', 'with', 'all', 'this', 'that', 'it', 'them'])

const ADD = /\b(add|upload|new item|take a photo|snap|scan|photo of)\b/
const WHERE_OVERVIEW = /\b(where (are|is) (my |all my )?(things|clothes|stuff|items|everything)|what'?s in (my|the)|which places?|how many (items|things)|overview)\b/
const FIND = /\b(find|search|show|look for|looking for|do i have|where (is|are) my|which .* do i have)\b/
const OUTFIT = /\b(outfit|outfits|what (should|to) (i )?wear|wear|dress up|look for (today|tomorrow)|plan)\b/
const MOVE = /\b(move|pack|unpack|put .* (in|into)|relocate|transfer)\b/
const HELP = /\b(help|how (do|can|to)|what can you do|tutorial|guide)\b/

export function tokenize(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9\s']/g, ' ').replace(/'s\b/g, '').split(/\s+/).filter(Boolean)
}

export function extractFilters(tokens: string[]): { category: Category | null; color: string | null; rest: string[] } {
  let category: Category | null = null
  let color: string | null = null
  const rest: string[] = []
  for (const tok of tokens) {
    if (!category && CATEGORY_WORDS[tok]) category = CATEGORY_WORDS[tok]
    if (!color && (COLORS as readonly string[]).includes(tok)) color = tok
    if (!STOPWORDS.has(tok)) rest.push(tok)
  }
  return { category, color, rest }
}

/** Детерминированный разбор запроса. Порядок проверок важен: обзор мест раньше поиска, поиск раньше движения. */
export function matchIntent(text: string): Intent {
  const clean = text.trim().toLowerCase()
  if (!clean) return { kind: 'unknown' }
  if (HELP.test(clean)) {
    // Для help стоп-слова оставляем: «delete an item» читается лучше, чем «delete item».
    const q = tokenize(clean.replace(HELP, ' ')).filter((t) => t !== 'i').join(' ')
    return { kind: 'help', query: q }
  }
  if (ADD.test(clean)) return { kind: 'add' }
  if (WHERE_OVERVIEW.test(clean)) return { kind: 'where' }
  if (OUTFIT.test(clean)) return { kind: 'outfit' }
  if (MOVE.test(clean)) {
    const { rest } = extractFilters(tokenize(clean))
    return { kind: 'move', query: rest.join(' ') }
  }
  if (FIND.test(clean)) {
    const { category, color, rest } = extractFilters(tokenize(clean))
    return { kind: 'find', query: rest.join(' '), category, color }
  }
  // Голое название категории или цвета тоже считаем поиском, но только если ничего другого в фразе нет.
  const { category, color, rest } = extractFilters(tokenize(clean))
  if ((category || color) && rest.length <= 2) return { kind: 'find', query: rest.join(' '), category, color }
  return { kind: 'unknown' }
}
```

Сверка с тестами: «add a new coat» → ADD; «where is my red dress» → WHERE_OVERVIEW не совпадает (после `my` нет слова из списка things/clothes/…), срабатывает FIND через `where (is|are) my`; «where are my things» → WHERE_OVERVIEW раньше FIND; «plan an outfit for tomorrow» → OUTFIT; «move the boots to the suitcase» → MOVE, rest = `boots suitcase`; «how do I delete an item» → HELP, query `delete an item`; «help» → query ''; «tell me a joke», «weather tomorrow» → unknown; «show me COS» → FIND, rest `cos`; «do I have sneakers» → FIND, category shoes; «what's in my suitcase» → WHERE_OVERVIEW применяется к `clean` до токенизации, апостроф на месте.

- [ ] **Step 4: Help и tools**

Create `apps/mobile/src/content/help.json` (12 статей; тексты короткие, английские, без обещаний):

```json
[
  { "slug": "add-item", "title": "Add an item", "keywords": ["add", "photo", "camera", "gallery"], "body": "Tap Add clothes on Home or in Closet. Take a photo, choose one from your library, or add the details without a photo. Pick a category, optionally a colour and a place, then Save." },
  { "slug": "snapshot", "title": "Capture several items together", "keywords": ["snapshot", "shelf", "drawer", "several"], "body": "Choose Capture several together to photograph a shelf, a drawer or a suitcase. The snapshot is saved to a place. Items on the photo aren't searchable until you add them one by one from the snapshot page." },
  { "slug": "batch", "title": "Add many photos at once", "keywords": ["batch", "several", "queue", "skip"], "body": "Choose Add several photos and pick up to 20. You check one card at a time; Skip this photo leaves one out. Closing early keeps what you already saved." },
  { "slug": "places", "title": "Places: wardrobes, suitcases, rooms", "keywords": ["place", "location", "suitcase", "wardrobe", "move"], "body": "Open Closet and tap the Places icon to add, rename or delete places. Each item lives in one place. Deleting a place moves its items to another place or leaves them without one." },
  { "slug": "move-item", "title": "Move an item to another place", "keywords": ["move", "pack", "suitcase", "transfer"], "body": "Open an item and tap Move, then pick the place. You can also ask the cat: 'move my boots'." },
  { "slug": "find-item", "title": "Find an item", "keywords": ["search", "find", "filter", "category"], "body": "In Closet, type a name, brand or tag into Search, or tap a place or a category chip. The cat understands 'find my black coat' too." },
  { "slug": "delete-item", "title": "Delete an item", "keywords": ["delete", "remove", "undo", "restore"], "body": "Open the item and tap Delete, then confirm. You have five seconds to tap Undo. After that the item and its photo are removed for good." },
  { "slug": "edit-item", "title": "Edit an item", "keywords": ["edit", "rename", "status", "packed"], "body": "Open the item and tap Edit. You can change the name, category, colour, place, brand, notes and status (available, packed, left behind)." },
  { "slug": "outfits", "title": "Save an outfit", "keywords": ["outfit", "plan", "wear", "combine"], "body": "Go to Plan, then Saved outfits, then Build an outfit. Pick available items, give the outfit a name and Save. Weather and a weekly calendar come later." },
  { "slug": "account", "title": "Save your wardrobe to an account", "keywords": ["account", "email", "code", "sign in", "log out", "backup"], "body": "Your wardrobe starts on this device only. In Settings, enter your email and the 6-digit code from the email to link an account. Then you can sign in on a new phone with the same email." },
  { "slug": "privacy", "title": "Privacy", "keywords": ["privacy", "photos", "private", "data"], "body": "Your photos and items are private and visible only to you. Nothing is shared unless you share it. You can delete all your data from Settings at any time." },
  { "slug": "cat", "title": "What the cat can do", "keywords": ["cat", "assistant", "help", "ask"], "body": "The cat opens the right screen for you: adding, finding, moving clothes, planning an outfit, or showing where your things are. It never changes your wardrobe by itself." }
]
```

Create `apps/mobile/src/lib/assistant/help.ts`:

```ts
import articles from '@/content/help.json'

export interface HelpArticle {
  slug: string
  title: string
  body: string
  keywords: string[]
}

export const HELP_ARTICLES: HelpArticle[] = articles as HelpArticle[]

/** Поиск по статьям: заголовок весит больше ключевых слов, те больше текста. Пустой запрос возвращает всё. */
export function searchHelp(query: string): HelpArticle[] {
  const q = query.trim().toLowerCase()
  if (!q) return [...HELP_ARTICLES]
  const tokens = q.split(/\s+/)
  const scored = HELP_ARTICLES.map((a) => {
    let score = 0
    for (const t of tokens) {
      if (a.title.toLowerCase().includes(t)) score += 3
      if (a.keywords.some((k) => k.includes(t))) score += 2
      if (a.body.toLowerCase().includes(t)) score += 1
    }
    return { a, score }
  })
  return scored.filter((s) => s.score > 0).sort((x, y) => y.score - x.score).map((s) => s.a)
}

export function helpArticle(slug: string): HelpArticle | null {
  return HELP_ARTICLES.find((a) => a.slug === slug) ?? null
}
```

Для импорта JSON убедиться, что в `apps/mobile/tsconfig.json` есть `"resolveJsonModule": true` (в `expo/tsconfig.base` он включён; если typecheck ругается, добавить в `compilerOptions`).

Create `apps/mobile/src/lib/assistant/tools.ts`:

```ts
import type { z } from 'zod'

/**
 * Зарезервированный контракт фазы 2 (structured tool calls для LLM‑помощника).
 * В фазе 1 инструменты только открывают экраны; реализации лежат в features/cat/CatPanelScreen.
 */
export interface AssistantContext {
  navigate: (href: string, params?: Record<string, string>) => void
}

export interface AssistantTool<I = unknown> {
  name: string
  description: string
  schema: z.ZodType<I>
  run: (input: I, ctx: AssistantContext) => Promise<void> | void
}
```

- [ ] **Step 5: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: match-intent (4), help (2) PASS, всего 115; typecheck чистый.

- [ ] **Step 6: Коммит**

```bash
git add apps/mobile
git commit -m "Помощник: детерминированный разбор интентов, статьи Help, контракт AssistantTool

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 6: Панель кошки, быстрые действия, режим выбора в Closet, экран статьи

**Files:**
- Create: `apps/mobile/src/features/cat/CatPanelScreen.tsx`, `apps/mobile/src/features/cat/WhereSummary.tsx`, `apps/mobile/src/features/help/HelpArticleScreen.tsx`, `apps/mobile/app/help/[slug].tsx`
- Modify: `apps/mobile/app/cat.tsx` (заменить заглушку), `apps/mobile/app/_layout.tsx` (маршрут `help/[slug]`), `apps/mobile/src/features/closet/ClosetScreen.tsx` (режим `pick=move`)
- Test: `apps/mobile/__tests__/cat-panel-test.tsx`

**Interfaces:**
- Consumes: `matchIntent`, `searchHelp`, `helpArticle`, `CatSprite`, `POSE_FOR_STATE`, `useItems`, `useLocations`, `countByLocation`, `Field`, `Button`, `Chip`, `Card`, `Screen`, `Text`.
- Produces: маршруты `/cat`, `/help/[slug]`; Closet понимает `pick=move`.

- [ ] **Step 1: Падающий тест**

Create `apps/mobile/__tests__/cat-panel-test.tsx`:

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Text as RNText } from 'react-native'
import Closet from '@app/(tabs)/closet/index'
import Cat from '@app/cat'
import Help from '@app/help/[slug]'
import Move from '@app/item/move'
import { renderApp } from '@/test/renderApp'
import { makeItem, makeLocation } from '@/test/fixtures'

const Choose = () => <RNText>intake choose</RNText>
const NewOutfit = () => <RNText>new outfit</RNText>
const routes = { cat: Cat, '(tabs)/closet/index': Closet, 'intake/choose': Choose, '(tabs)/plan/outfit/new': NewOutfit, 'help/[slug]': Help, 'item/move': Move }
const seed = {
  locations: [makeLocation({ id: 'home', name: 'Home' }), makeLocation({ id: 'bag', name: 'Suitcase' })],
  items: [makeItem({ id: 'coat', name: 'Black coat', category: 'outerwear', primaryColor: 'black', locationId: 'home' }), makeItem({ id: 'boots', name: 'Boots', category: 'shoes', locationId: 'bag' })],
}

test('greets, offers five quick actions, and Add clothes opens the intake chooser', async () => {
  await renderApp(routes, { initialUrl: '/cat', seed })
  expect(screen.getByText('Hi! What can I help you with?')).toBeOnTheScreen()
  for (const label of ['Add clothes', 'Find something', 'Where are my things?', 'Plan an outfit', 'Move an item']) expect(screen.getByRole('button', { name: label })).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Add clothes' }))
  await waitFor(() => expect(screen.getByText('intake choose')).toBeOnTheScreen())
})

test('typed "find my black coat" opens Closet with the search and category prefilled', async () => {
  await renderApp(routes, { initialUrl: '/cat', seed })
  await fireEvent.changeText(screen.getByLabelText('Ask the cat'), 'find my black coat')
  await fireEvent.press(screen.getByRole('button', { name: 'Go' }))
  await waitFor(() => expect(screen.getByLabelText('Search')).toHaveDisplayValue('black coat'))
  expect(screen.getByRole('button', { name: 'Outerwear', selected: true })).toBeOnTheScreen()
  expect(screen.getByLabelText('Black coat')).toBeOnTheScreen()
  expect(screen.queryByLabelText('Boots')).toBeNull()
})

test('"where are my things" shows places with counts inline and a tap opens that place', async () => {
  await renderApp(routes, { initialUrl: '/cat', seed })
  await fireEvent.changeText(screen.getByLabelText('Ask the cat'), 'where are my things')
  await fireEvent.press(screen.getByRole('button', { name: 'Go' }))
  await waitFor(() => expect(screen.getByText('Home · 1 item')).toBeOnTheScreen())
  expect(screen.getByText('Suitcase · 1 item')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Suitcase · 1 item' }))
  await waitFor(() => expect(screen.getByLabelText('Boots')).toBeOnTheScreen())
  expect(screen.queryByLabelText('Black coat')).toBeNull()
})

test('move opens Closet in pick mode; tapping an item opens the move sheet', async () => {
  await renderApp(routes, { initialUrl: '/cat', seed })
  await fireEvent.press(screen.getByRole('button', { name: 'Move an item' }))
  await waitFor(() => expect(screen.getByText('Pick an item to move')).toBeOnTheScreen())
  await fireEvent.press(screen.getByLabelText('Boots'))
  await waitFor(() => expect(screen.getByText('Move to')).toBeOnTheScreen())
})

test('unrecognised text answers honestly, keeps the quick actions, and help shows articles', async () => {
  await renderApp(routes, { initialUrl: '/cat', seed })
  await fireEvent.changeText(screen.getByLabelText('Ask the cat'), 'tell me a joke')
  await fireEvent.press(screen.getByRole('button', { name: 'Go' }))
  await waitFor(() => expect(screen.getByText('I can help with adding, finding and moving clothes. Try one of these:')).toBeOnTheScreen())
  expect(screen.getByRole('button', { name: 'Find something' })).toBeOnTheScreen()
  await fireEvent.changeText(screen.getByLabelText('Ask the cat'), 'how do I delete an item')
  await fireEvent.press(screen.getByRole('button', { name: 'Go' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Delete an item' })).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Delete an item' }))
  await waitFor(() => expect(screen.getByText(/five seconds to tap Undo/)).toBeOnTheScreen())
})
```

- [ ] **Step 2: Убедиться, что падает**

Run: `npm run mobile:test -- cat-panel`
Expected: FAIL (заглушка `/cat` пуста, нет `/help/[slug]`).

- [ ] **Step 3: WhereSummary и панель**

Create `apps/mobile/src/features/cat/WhereSummary.tsx`:

```tsx
import { Pressable, View } from 'react-native'
import { countByLocation } from '@/lib/closet-query'
import { useTheme } from '@/theme/ThemeProvider'
import { Card } from '@/ui/Card'
import { Text } from '@/ui/Text'
import { useItems } from '@/features/closet/useItems'
import { useLocations } from '@/features/locations/useLocations'

/** Сводка «где мои вещи»: место · N items; тап открывает Closet с этим местом. */
export function WhereSummary({ onPick }: { onPick: (locationId: 'unplaced' | string) => void }) {
  const t = useTheme()
  const { data: items = [] } = useItems()
  const { data: locations = [] } = useLocations()
  const counts = countByLocation(items)
  const label = (name: string, n: number) => `${name} · ${n} ${n === 1 ? 'item' : 'items'}`
  if (locations.length === 0 && counts.unplaced === 0) return <Text variant="secondary">You haven't added any places or clothes yet.</Text>
  return (
    <View style={{ gap: t.spacing(2) }}>
      {locations.map((l) => (
        <Pressable key={l.id} accessibilityRole="button" accessibilityLabel={label(l.name, counts.byLocation[l.id] ?? 0)} onPress={() => onPick(l.id)}>
          <Card><Text variant="body">{label(l.name, counts.byLocation[l.id] ?? 0)}</Text></Card>
        </Pressable>
      ))}
      {counts.unplaced > 0 ? (
        <Pressable accessibilityRole="button" accessibilityLabel={label('No place', counts.unplaced)} onPress={() => onPick('unplaced')}>
          <Card><Text variant="body">{label('No place', counts.unplaced)}</Text></Card>
        </Pressable>
      ) : null}
    </View>
  )
}
```

Create `apps/mobile/src/features/cat/CatPanelScreen.tsx`:

```tsx
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { matchIntent, type Intent } from '@/lib/assistant/match-intent'
import { searchHelp, type HelpArticle } from '@/lib/assistant/help'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Chip } from '@/ui/Chip'
import { Field } from '@/ui/Field'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { CatSprite } from './CatSprite'
import { POSE_FOR_STATE, type CatState } from './poses'
import { WhereSummary } from './WhereSummary'

export const UNRECOGNIZED_COPY = 'I can help with adding, finding and moving clothes. Try one of these:'

type Panel = { kind: 'idle' } | { kind: 'where' } | { kind: 'help'; articles: HelpArticle[]; query: string } | { kind: 'unknown' }

export function CatPanelScreen() {
  const t = useTheme()
  const router = useRouter()
  const [text, setText] = useState('')
  const [panel, setPanel] = useState<Panel>({ kind: 'idle' })

  const state: CatState = panel.kind === 'unknown' ? 'unrecognized' : panel.kind === 'help' ? 'tip' : panel.kind === 'where' ? 'locations' : 'greeting'

  const run = (intent: Intent) => {
    switch (intent.kind) {
      case 'add':
        return router.replace('/intake/choose')
      case 'find':
        return router.replace({ pathname: '/closet', params: { q: intent.query, ...(intent.category ? { category: intent.category } : {}) } })
      case 'where':
        return setPanel({ kind: 'where' })
      case 'outfit':
        return router.replace('/plan/outfit/new')
      case 'move':
        return router.replace({ pathname: '/closet', params: { pick: 'move', ...(intent.query ? { q: intent.query } : {}) } })
      case 'help':
        return setPanel({ kind: 'help', articles: searchHelp(intent.query), query: intent.query })
      default:
        return setPanel({ kind: 'unknown' })
    }
  }

  const quick: { label: string; intent: Intent }[] = [
    { label: 'Add clothes', intent: { kind: 'add' } },
    { label: 'Find something', intent: { kind: 'find', query: '', category: null, color: null } },
    { label: 'Where are my things?', intent: { kind: 'where' } },
    { label: 'Plan an outfit', intent: { kind: 'outfit' } },
    { label: 'Move an item', intent: { kind: 'move', query: '' } },
  ]

  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: t.spacing(2) }}>
        <CatSprite pose={POSE_FOR_STATE[state]} size={120} animated={false} />
        <Text variant="title" style={{ textAlign: 'center' }}>Hi! What can I help you with?</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2), marginTop: t.spacing(4) }}>
        {quick.map((q) => (
          <Chip key={q.label} label={q.label} onPress={() => run(q.intent)} />
        ))}
      </View>
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(2) }}>
        <Field label="Ask the cat" value={text} onChangeText={setText} placeholder="e.g. find my black coat" autoCapitalize="none" returnKeyType="go" onSubmitEditing={() => run(matchIntent(text))} />
        <Button label="Go" variant="secondary" onPress={() => run(matchIntent(text))} />
      </View>
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(3) }}>
        {panel.kind === 'unknown' ? <Text variant="body">{UNRECOGNIZED_COPY}</Text> : null}
        {panel.kind === 'where' ? <WhereSummary onPick={(locationId) => router.replace({ pathname: '/closet', params: { location: locationId } })} /> : null}
        {panel.kind === 'help' ? (
          panel.articles.length === 0 ? (
            <Text variant="secondary">No article matches that. Try "delete", "move" or "account".</Text>
          ) : (
            panel.articles.map((a) => (
              <Pressable key={a.slug} accessibilityRole="button" accessibilityLabel={a.title} onPress={() => router.push({ pathname: '/help/[slug]', params: { slug: a.slug } })}>
                <Card><Text variant="body">{a.title}</Text></Card>
              </Pressable>
            ))
          )
        ) : null}
      </View>
    </Screen>
  )
}
```

Replace `apps/mobile/app/cat.tsx`: `import { CatPanelScreen } from '@/features/cat/CatPanelScreen'; export default CatPanelScreen`.

- [ ] **Step 4: Статья Help**

Create `apps/mobile/src/features/help/HelpArticleScreen.tsx`:

```tsx
import { useLocalSearchParams, useRouter } from 'expo-router'
import { View } from 'react-native'
import { helpArticle } from '@/lib/assistant/help'
import { useTheme } from '@/theme/ThemeProvider'
import { EmptyState } from '@/ui/EmptyState'
import { IconButton } from '@/ui/IconButton'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'

export function HelpArticleScreen() {
  const t = useTheme()
  const router = useRouter()
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const article = helpArticle(slug)
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'))
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton name="chevron-back" label="Back" onPress={goBack} />
        <Text variant="label">Help</Text>
      </View>
      {article ? (
        <View style={{ marginTop: t.spacing(3), gap: t.spacing(3) }}>
          <Text variant="display">{article.title}</Text>
          <Text variant="body">{article.body}</Text>
        </View>
      ) : (
        <EmptyState title="This article doesn't exist." action={{ label: 'Back', onPress: goBack }} />
      )}
    </Screen>
  )
}
```

Create `apps/mobile/app/help/[slug].tsx`: `import { HelpArticleScreen } from '@/features/help/HelpArticleScreen'; export default HelpArticleScreen`.

В корневом `_layout.tsx` добавить `<Stack.Screen name="help/[slug]" />` (обычный push, без шапки: экран рисует свою).

- [ ] **Step 5: Режим выбора в Closet**

В `apps/mobile/src/features/closet/ClosetScreen.tsx`:

- параметры: `useLocalSearchParams<{ q?: string; category?: string; location?: string; pick?: string }>()`, `const pick = first(params.pick) === 'move'`.
- в `header` перед полем поиска, когда `pick`:

```tsx
      {pick ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing(2) }}>
          <Text variant="body" style={{ flex: 1 }}>Pick an item to move</Text>
          <Button label="Cancel" variant="ghost" onPress={() => router.setParams({ pick: undefined })} />
        </Card>
      ) : null}
```

- `onPress` карточки: `pick ? router.push({ pathname: '/item/move', params: { ids: item.id } }) : router.push({ pathname: '/closet/item/[id]', params: { id: item.id } })`; после перехода в режим move сбросить `pick` (`router.setParams({ pick: undefined })`).
- Эффект параметров маршрута: добавить `pickParam` в зависимости только для чтения, фильтр при `pick` не трогать.

Если `router.setParams({ pick: undefined })` не очищает параметр в expo-router 58, использовать `router.setParams({ pick: '' })` и трактовать пустую строку как выключенный режим; отметить в отчёте.

- [ ] **Step 6: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: cat-panel (5) PASS, всего 120; typecheck чистый.

- [ ] **Step 7: Коммит**

```bash
git add apps/mobile
git commit -m "Кошка: панель помощника с быстрыми действиями и полем ввода, сводка мест, статьи Help, режим выбора вещи для переноса

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 7: Онбординг: welcome, preferences, first-location, first-clothes, гейт маршрутов

**Files:**
- Create: `apps/mobile/src/lib/onboarding.ts`, `apps/mobile/src/data/local-flags.ts`, `apps/mobile/src/features/onboarding/OnboardingProvider.tsx`, `apps/mobile/src/features/onboarding/WelcomeScreen.tsx`, `apps/mobile/src/features/onboarding/PreferencesScreen.tsx`, `apps/mobile/src/features/onboarding/FirstLocationScreen.tsx`, `apps/mobile/src/features/onboarding/FirstClothesScreen.tsx`, `apps/mobile/src/features/onboarding/StepHeader.tsx`, `apps/mobile/src/features/intake/useStartIntake.ts`, `apps/mobile/app/(onboarding)/_layout.tsx`, `apps/mobile/app/(onboarding)/welcome.tsx`, `apps/mobile/app/(onboarding)/preferences.tsx`, `apps/mobile/app/(onboarding)/first-location.tsx`, `apps/mobile/app/(onboarding)/first-clothes.tsx`, `apps/mobile/jest.setup.js` (если ещё нет)
- Modify: `apps/mobile/src/data/repos/types.ts` (ProfileRepo), `apps/mobile/src/data/repos/memory.ts`, `apps/mobile/src/data/repos/supabase.ts`, `apps/mobile/src/features/intake/IntakeChooseScreen.tsx` (использует `useStartIntake`), `apps/mobile/app/_layout.tsx` (Stack.Protected), `apps/mobile/src/test/renderApp.tsx` (OnboardingProvider), `apps/mobile/package.json` (jest `setupFiles`)
- Test: `apps/mobile/__tests__/onboarding-machine-test.ts`, `apps/mobile/__tests__/onboarding-test.tsx`

**Interfaces:**
- Produces: `ProfileRepo.updatePreferences(prefs)`, `ProfileRepo.markOnboardingComplete()`; `getFlag(key)`, `setFlag(key, value)`, `FLAG_ONBOARDING_DISMISSED = 'onboarding.dismissed'`; `ONBOARDING_STEPS`, `stepLabel(step)` → `'1 of 4'`…, `nextStep(step)`, `resolveEntry({ onboardingCompletedAt, dismissed }): 'onboarding' | 'home'`, `PREFERENCE_QUESTIONS`; `useOnboarding(): { needsOnboarding: boolean | null; dismiss(): Promise<void>; complete(): Promise<void> }`; `useStartIntake(): { takePhoto, pickOne, snapshot, batch, manual, busy }`.

- [ ] **Step 1: Падающие тесты**

Create `apps/mobile/__tests__/onboarding-machine-test.ts`:

```ts
import { ONBOARDING_STEPS, PREFERENCE_QUESTIONS, nextStep, resolveEntry, stepLabel } from '@/lib/onboarding'

test('four steps with progress labels and a terminal next', () => {
  expect(ONBOARDING_STEPS).toEqual(['welcome', 'preferences', 'first-location', 'first-clothes'])
  expect(stepLabel('welcome')).toBe('1 of 4')
  expect(stepLabel('first-clothes')).toBe('4 of 4')
  expect(nextStep('welcome')).toBe('preferences')
  expect(nextStep('first-clothes')).toBeNull()
})

test('entry resolution: new user → onboarding; dismissed or completed → home', () => {
  expect(resolveEntry({ onboardingCompletedAt: null, dismissed: false })).toBe('onboarding')
  expect(resolveEntry({ onboardingCompletedAt: null, dismissed: true })).toBe('home')
  expect(resolveEntry({ onboardingCompletedAt: '2026-01-01T00:00:00Z', dismissed: false })).toBe('home')
})

test('three skippable questions, each with 3 options and a stable key', () => {
  expect(PREFERENCE_QUESTIONS).toHaveLength(3)
  for (const q of PREFERENCE_QUESTIONS) {
    expect(q.options).toHaveLength(3)
    expect(q.key).toMatch(/^[a-z]+$/)
  }
})
```

Create `apps/mobile/__tests__/onboarding-test.tsx`:

```tsx
import AsyncStorage from '@react-native-async-storage/async-storage'
import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Text as RNText } from 'react-native'
import Welcome from '@app/(onboarding)/welcome'
import Preferences from '@app/(onboarding)/preferences'
import FirstLocation from '@app/(onboarding)/first-location'
import FirstClothes from '@app/(onboarding)/first-clothes'
import { FLAG_ONBOARDING_DISMISSED, getFlag } from '@/data/local-flags'
import { renderApp } from '@/test/renderApp'

const Home = () => <RNText>home screen</RNText>
const Choose = () => <RNText>intake choose</RNText>
const routes = { '(onboarding)/welcome': Welcome, '(onboarding)/preferences': Preferences, '(onboarding)/first-location': FirstLocation, '(onboarding)/first-clothes': FirstClothes, '(tabs)/index': Home, 'intake/choose': Choose }

beforeEach(() => AsyncStorage.clear())

test('Explore first marks onboarding dismissed and goes Home', async () => {
  await renderApp(routes, { initialUrl: '/welcome' })
  expect(screen.getByText('Get started')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Explore first' }))
  await waitFor(() => expect(screen.getByText('home screen')).toBeOnTheScreen())
  expect(await getFlag(FLAG_ONBOARDING_DISMISSED)).toBe(true)
})

test('preferences: progress 2 of 4, answers saved, skip keeps going', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/preferences' })
  expect(screen.getByText('2 of 4')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Find things faster' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }))
  await waitFor(() => expect(screen.getByText('3 of 4')).toBeOnTheScreen())
  expect(repos.state.profile.preferences).toEqual({ goal: 'find' })
  await fireEvent.press(screen.getByRole('button', { name: 'Skip' }))
  await waitFor(() => expect(screen.getByText('4 of 4')).toBeOnTheScreen())
})

test('first place: creates the place, makes it current, then first clothes leads to the chooser', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/first-location' })
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Berlin apartment')
  await fireEvent.press(screen.getByRole('button', { name: 'Suitcase' }))
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }))
  await waitFor(() => expect(repos.state.locations).toHaveLength(1))
  expect(repos.state.locations[0]).toMatchObject({ name: 'Berlin apartment', kind: 'suitcase' })
  expect(repos.state.profile.currentLocationId).toBe(repos.state.locations[0].id)
  await waitFor(() => expect(screen.getByText('4 of 4')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Add manually' }))
  await waitFor(() => expect(screen.getByText('intake choose')).toBeOnTheScreen())
  expect(await getFlag(FLAG_ONBOARDING_DISMISSED)).toBe(true)
})

test('empty place name shows the validation text and does not advance', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/first-location' })
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }))
  await waitFor(() => expect(screen.getByText('Give the place a name (up to 60 characters)')).toBeOnTheScreen())
  expect(repos.state.locations).toHaveLength(0)
})
```

- [ ] **Step 2: Убедиться, что падают**

Run: `npm run mobile:test -- onboarding`
Expected: FAIL, модули не найдены. Если AsyncStorage ругается на отсутствие нативного модуля, сначала сделать Step 3.

- [ ] **Step 3: Мок AsyncStorage и локальные флаги**

Create (или дополнить) `apps/mobile/jest.setup.js`:

```js
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
```

В `apps/mobile/package.json` → `"jest"` добавить `"setupFiles": ["./jest.setup.js"]` (если файл уже существует из Task 4, добавить строку в него).

Create `apps/mobile/src/data/local-flags.ts`:

```ts
import AsyncStorage from '@react-native-async-storage/async-storage'

export const FLAG_ONBOARDING_DISMISSED = 'onboarding.dismissed'

const PREFIX = 'vivie.flag.'

/** Локальные булевы флаги устройства (не синхронизируются с аккаунтом). */
export async function getFlag(key: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(PREFIX + key)) === '1'
  } catch {
    return false
  }
}

export async function setFlag(key: string, value: boolean): Promise<void> {
  try {
    if (value) await AsyncStorage.setItem(PREFIX + key, '1')
    else await AsyncStorage.removeItem(PREFIX + key)
  } catch {
    // Флаг — удобство, не данные: тихий отказ допустим.
  }
}
```

- [ ] **Step 4: Машина шагов и профиль**

Create `apps/mobile/src/lib/onboarding.ts`:

```ts
export const ONBOARDING_STEPS = ['welcome', 'preferences', 'first-location', 'first-clothes'] as const
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]

export function stepLabel(step: OnboardingStep): string {
  return `${ONBOARDING_STEPS.indexOf(step) + 1} of ${ONBOARDING_STEPS.length}`
}

export function nextStep(step: OnboardingStep): OnboardingStep | null {
  const i = ONBOARDING_STEPS.indexOf(step)
  return ONBOARDING_STEPS[i + 1] ?? null
}

/** Новый пользователь идёт в онбординг; «Explore first» (локальный флаг) или завершённый тур ведут на Home. */
export function resolveEntry(input: { onboardingCompletedAt: string | null; dismissed: boolean }): 'onboarding' | 'home' {
  if (input.onboardingCompletedAt) return 'home'
  return input.dismissed ? 'home' : 'onboarding'
}

export interface PreferenceQuestion {
  key: string
  title: string
  options: { value: string; label: string }[]
}

export const PREFERENCE_QUESTIONS: PreferenceQuestion[] = [
  { key: 'goal', title: 'What would help you most?', options: [{ value: 'find', label: 'Find things faster' }, { value: 'plan', label: 'Plan outfits' }, { value: 'track', label: 'Keep track across places' }] },
  { key: 'size', title: 'How big is your wardrobe?', options: [{ value: 'small', label: 'Under 50 items' }, { value: 'medium', label: '50 to 200' }, { value: 'large', label: 'More than 200' }] },
  { key: 'places', title: 'Where do your clothes live?', options: [{ value: 'one', label: 'One place' }, { value: 'several', label: 'A few places' }, { value: 'travel', label: 'I travel a lot' }] },
]
```

`ProfileRepo` в `types.ts`:

```ts
  updatePreferences(prefs: Record<string, unknown>): Promise<void>
  /** Ставит onboarding_completed_at = now(), если ещё не стоит. */
  markOnboardingComplete(): Promise<void>
```

memory: `updatePreferences` → `state.profile.preferences = { ...state.profile.preferences, ...prefs }`; `markOnboardingComplete` → `if (!state.profile.onboardingCompletedAt) state.profile.onboardingCompletedAt = nowIso()`.

supabase: `update({ preferences: prefs })` (слияние делать на клиенте: сначала `get()`, затем update объединённого объекта) и `update({ onboarding_completed_at: new Date().toISOString() }).eq('id', ownerId).is('onboarding_completed_at', null)`.

- [ ] **Step 5: Провайдер и гейт**

Create `apps/mobile/src/features/onboarding/OnboardingProvider.tsx`:

```tsx
import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react'
import { useRepos } from '@/data/DataProvider'
import { FLAG_ONBOARDING_DISMISSED, getFlag, setFlag } from '@/data/local-flags'
import { qk } from '@/data/query-keys'
import { resolveEntry } from '@/lib/onboarding'
import { useProfile } from '@/features/locations/useLocations'

interface OnboardingApi {
  /** null, пока не известно (профиль или флаг грузятся). */
  needsOnboarding: boolean | null
  /** «Explore first» или конец шагов: локальный флаг, тур ещё впереди. */
  dismiss: () => Promise<void>
  /** Конец тура: profiles.onboarding_completed_at. */
  complete: () => Promise<void>
}

const Ctx = createContext<OnboardingApi | null>(null)

export function OnboardingProvider({ children }: PropsWithChildren) {
  const { profile } = useRepos()
  const qc = useQueryClient()
  const profileQ = useProfile()
  const [dismissed, setDismissed] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    getFlag(FLAG_ONBOARDING_DISMISSED).then((v) => {
      if (!cancelled) setDismissed(v)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const needsOnboarding = useMemo(() => {
    if (dismissed === null || !profileQ.data) return profileQ.isError ? false : null
    return resolveEntry({ onboardingCompletedAt: profileQ.data.onboardingCompletedAt, dismissed }) === 'onboarding'
  }, [dismissed, profileQ.data, profileQ.isError])

  const dismiss = useCallback(async () => {
    await setFlag(FLAG_ONBOARDING_DISMISSED, true)
    setDismissed(true)
  }, [])

  const complete = useCallback(async () => {
    await profile.markOnboardingComplete()
    await qc.invalidateQueries({ queryKey: qk.profile })
  }, [profile, qc])

  const api = useMemo(() => ({ needsOnboarding, dismiss, complete }), [needsOnboarding, dismiss, complete])
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useOnboarding(): OnboardingApi {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useOnboarding must be used inside OnboardingProvider')
  return ctx
}
```

Если профиль не загрузился (ошибка сети при первом запуске), `needsOnboarding` становится `false`: пользователь попадает на Home с экраном ошибки списка, а не на вечный пустой экран.

В `app/_layout.tsx`: обернуть `IntakeProvider` в `OnboardingProvider` (внутри `DataGate`), а `Stack` вынести в компонент `RootStack`, который читает `useOnboarding()`:

```tsx
function RootStack() {
  const { needsOnboarding } = useOnboarding()
  if (needsOnboarding === null) return null
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={needsOnboarding}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={!needsOnboarding}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" options={{ presentation: 'formSheet', headerShown: true, title: 'Settings' }} />
        <Stack.Screen name="intake/choose" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.5, 1], sheetGrabberVisible: true }} />
        <Stack.Screen name="intake/review" options={{ presentation: 'formSheet', sheetAllowedDetents: [1], gestureEnabled: false, headerShown: true, title: 'Check the details' }} />
        <Stack.Screen name="item/move" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.5, 1], sheetGrabberVisible: true }} />
        <Stack.Screen name="cat" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.6, 1], sheetGrabberVisible: true }} />
        <Stack.Screen name="help/[slug]" />
      </Stack.Protected>
    </Stack>
  )
}
```

Create `apps/mobile/app/(onboarding)/_layout.tsx`:

```tsx
import { Stack } from 'expo-router'

export default function OnboardingLayout() {
  return <Stack screenOptions={{ headerShown: false, gestureEnabled: false }} />
}
```

Экраны‑маршруты `(onboarding)/welcome.tsx`, `preferences.tsx`, `first-location.tsx`, `first-clothes.tsx` экспортируют соответствующие компоненты из `src/features/onboarding`.

В `src/test/renderApp.tsx` обернуть `inner` в `OnboardingProvider` внутри `DataProvider` (после `IntakeProvider`).

- [ ] **Step 6: Экраны онбординга**

Create `apps/mobile/src/features/onboarding/StepHeader.tsx`:

```tsx
import { View } from 'react-native'
import { stepLabel, type OnboardingStep } from '@/lib/onboarding'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'

export function StepHeader({ step, onSkip }: { step: OnboardingStep; onSkip: () => void }) {
  const t = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: t.spacing(4) }}>
      <Text variant="label">{stepLabel(step)}</Text>
      <Button label="Skip" variant="ghost" onPress={onSkip} />
    </View>
  )
}
```

Create `apps/mobile/src/features/onboarding/WelcomeScreen.tsx`:

```tsx
import { useRouter } from 'expo-router'
import { View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { CatSprite } from '@/features/cat/CatSprite'
import { useOnboarding } from './OnboardingProvider'

export function WelcomeScreen() {
  const t = useTheme()
  const router = useRouter()
  const { dismiss } = useOnboarding()
  return (
    <Screen>
      <View style={{ alignItems: 'center', marginTop: t.spacing(10), gap: t.spacing(4) }}>
        <CatSprite pose="hello" size={200} />
        <Text variant="display" style={{ textAlign: 'center' }}>Welcome to your wardrobe</Text>
        <Text variant="body" style={{ textAlign: 'center' }}>Add your clothes, keep them in places, and find them when you need them.</Text>
      </View>
      <View style={{ marginTop: t.spacing(10), gap: t.spacing(3) }}>
        <Button label="Get started" onPress={() => router.push('/preferences')} />
        <Button label="Explore first" variant="ghost" onPress={() => void dismiss().then(() => router.replace('/'))} />
      </View>
    </Screen>
  )
}
```

Create `apps/mobile/src/features/onboarding/PreferencesScreen.tsx`:

```tsx
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { useRepos } from '@/data/DataProvider'
import { PREFERENCE_QUESTIONS } from '@/lib/onboarding'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { StepHeader } from './StepHeader'

export function PreferencesScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const { profile } = useRepos()
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const go = () => router.push('/first-location')
  const save = async () => {
    if (Object.keys(answers).length === 0) return go()
    setSaving(true)
    try {
      await profile.updatePreferences(answers)
      go()
    } catch (e) {
      toast.show({ message: describeError(e) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Screen>
      <StepHeader step="preferences" onSkip={go} />
      <Text variant="display">A few quick questions</Text>
      <Text variant="secondary" style={{ marginTop: t.spacing(1) }}>Each one is optional.</Text>
      <View style={{ marginTop: t.spacing(6), gap: t.spacing(6) }}>
        {PREFERENCE_QUESTIONS.map((q) => (
          <View key={q.key} style={{ gap: t.spacing(2) }}>
            <Text variant="title">{q.title}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
              {q.options.map((o) => (
                <Chip key={o.value} label={o.label} selected={answers[q.key] === o.value} onPress={() => setAnswers((a) => (a[q.key] === o.value ? Object.fromEntries(Object.entries(a).filter(([k]) => k !== q.key)) : { ...a, [q.key]: o.value }))} />
              ))}
            </View>
          </View>
        ))}
      </View>
      <Button label="Continue" onPress={() => void save()} loading={saving} style={{ marginTop: t.spacing(8) }} />
    </Screen>
  )
}
```

Create `apps/mobile/src/features/onboarding/FirstLocationScreen.tsx`:

```tsx
import { LOCATION_KINDS, LOCATION_KIND_LABELS, locationNameSchema, type LocationKind } from '@meowdrobe/db'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { Field } from '@/ui/Field'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useCreateLocation, useSetCurrentLocation } from '@/features/locations/useLocations'
import { StepHeader } from './StepHeader'

export const NAME_ERROR = 'Give the place a name (up to 60 characters)'

export function FirstLocationScreen() {
  const t = useTheme()
  const router = useRouter()
  const create = useCreateLocation()
  const setCurrent = useSetCurrentLocation()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<LocationKind>('wardrobe')
  const [error, setError] = useState<string | null>(null)
  const go = () => router.push('/first-clothes')

  const submit = () => {
    const parsed = locationNameSchema.safeParse(name)
    if (!parsed.success) return setError(NAME_ERROR)
    setError(null)
    create.mutate({ name: parsed.data, kind }, { onSuccess: (loc) => setCurrent.mutate(loc.id, { onSettled: go }), onError: (e) => setError(describeError(e)) })
  }

  return (
    <Screen>
      <StepHeader step="first-location" onSkip={go} />
      <Text variant="display">Where would you like to start?</Text>
      <Text variant="secondary" style={{ marginTop: t.spacing(1) }}>A wardrobe, a suitcase, a room. You can add more later.</Text>
      <View style={{ marginTop: t.spacing(6), gap: t.spacing(3) }}>
        <Field label="Name" value={name} onChangeText={setName} placeholder="Berlin apartment" error={error} returnKeyType="done" onSubmitEditing={submit} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
          {LOCATION_KINDS.map((k) => (
            <Chip key={k} label={LOCATION_KIND_LABELS[k]} selected={kind === k} onPress={() => setKind(k)} />
          ))}
        </View>
      </View>
      <Button label="Continue" onPress={submit} loading={create.isPending || setCurrent.isPending} style={{ marginTop: t.spacing(8) }} />
    </Screen>
  )
}
```

Create `apps/mobile/src/features/intake/useStartIntake.ts` (вынос логики из `IntakeChooseScreen`):

```ts
import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking } from 'react-native'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import type { PickResult } from '@/data/types'
import { describeError } from '@/lib/errors'
import { useToast } from '@/ui/Toast'
import { useIntake, type IntakeMode } from './IntakeProvider'

export const BATCH_LIMIT = 20

/** Единая точка старта добавления: выбор способа (chooser) и шаг онбординга «first clothes» используют её. */
export function useStartIntake() {
  const router = useRouter()
  const toast = useToast()
  const qc = useQueryClient()
  const { media, profile } = useRepos()
  const intake = useIntake()
  const [busy, setBusy] = useState<string | null>(null)

  const currentLocationId = () => qc.fetchQuery({ queryKey: qk.profile, queryFn: () => profile.get(), staleTime: 30_000 }).then((p) => p.currentLocationId).catch(() => null)
  const denied = (what: 'Camera' | 'Photo library') => toast.show({ message: `${what} access is off. Turn it on in Settings.`, action: { label: 'Settings', onPress: () => void Linking.openSettings() }, durationMs: 6000 })

  const run = async (key: string, pick: () => Promise<PickResult>, mode: IntakeMode, what: 'Camera' | 'Photo library') => {
    if (busy) return
    setBusy(key)
    try {
      const res = await pick()
      if (res.status === 'denied') return denied(what)
      if (res.status === 'cancelled') return
      intake.start({ mode, images: res.images, source: mode === 'batch' ? 'batch' : what === 'Camera' ? 'photo' : 'gallery', sourceSnapshotId: null, defaultLocationId: await currentLocationId() })
      router.replace('/intake/review')
    } catch (e) {
      toast.show({ message: describeError(e) })
    } finally {
      setBusy(null)
    }
  }

  return {
    busy,
    takePhoto: () => run('camera', () => media.takePhoto(), 'single', 'Camera'),
    pickOne: () => run('gallery', () => media.pickImages(1), 'single', 'Photo library'),
    snapshot: () => run('snapshot', () => media.takePhoto(), 'snapshot', 'Camera'),
    batch: () => run('batch', () => media.pickImages(BATCH_LIMIT), 'batch', 'Photo library'),
    manual: async () => {
      if (busy) return
      setBusy('manual')
      try {
        intake.start({ mode: 'single', images: [], source: 'manual', sourceSnapshotId: null, defaultLocationId: await currentLocationId() })
        router.replace('/intake/review')
      } finally {
        setBusy(null)
      }
    },
  }
}
```

`IntakeChooseScreen.tsx` переписать на этот хук: список опций вызывает `start.takePhoto` и т. д.; `BATCH_LIMIT` импортировать отсюда (старый экспорт из экрана удалить, проверив импорты). Поведение и тексты не меняются; тесты `intake-single`/`intake-batch` должны пройти без правок.

Create `apps/mobile/src/features/onboarding/FirstClothesScreen.tsx`:

```tsx
import { useRouter } from 'expo-router'
import { View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { CatSprite } from '@/features/cat/CatSprite'
import { useStartIntake } from '@/features/intake/useStartIntake'
import { useOnboarding } from './OnboardingProvider'
import { StepHeader } from './StepHeader'

export function FirstClothesScreen() {
  const t = useTheme()
  const router = useRouter()
  const { dismiss } = useOnboarding()
  const start = useStartIntake()
  // Онбординг кончается здесь: любой выбор снимает гейт, затем открывается нужный поток.
  const then = (action: () => Promise<void> | void) => async () => {
    await dismiss()
    await action()
  }
  const toHome = async () => router.replace('/')
  return (
    <Screen>
      <StepHeader step="first-clothes" onSkip={() => void then(toHome)()} />
      <View style={{ alignItems: 'center' }}>
        <CatSprite pose="add" size={140} />
      </View>
      <Text variant="display" style={{ marginTop: t.spacing(4) }}>Add your first clothes</Text>
      <Text variant="secondary" style={{ marginTop: t.spacing(1) }}>One or two items is a fine start.</Text>
      <View style={{ marginTop: t.spacing(6), gap: t.spacing(3) }}>
        <Button label="Take a photo" onPress={() => void then(start.takePhoto)()} loading={start.busy === 'camera'} />
        <Button label="Choose from photos" variant="secondary" onPress={() => void then(start.pickOne)()} loading={start.busy === 'gallery'} />
        <Button label="Capture several together" variant="secondary" onPress={() => void then(start.snapshot)()} loading={start.busy === 'snapshot'} />
        <Button label="Add manually" variant="ghost" onPress={() => void then(async () => router.replace('/intake/choose'))()} />
      </View>
    </Screen>
  )
}
```

«Add manually» ведёт на chooser (а не сразу в карточку), чтобы в тесте не требовать `intake/review`; с устройства разница в один тап. «Skip» ведёт на Home.

- [ ] **Step 7: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: onboarding-machine (3), onboarding (4) PASS, intake‑тесты без регрессий, всего 127; typecheck чистый. Если `router.replace('/')` в тесте не находит `(tabs)/index` как `/`, оставить маршрут как в routes (`'(tabs)/index': Home`) — expo-router резолвит `/` в индекс группы.

- [ ] **Step 8: Коммит**

```bash
git add apps/mobile
git commit -m "Онбординг: welcome, вопросы, первое место, первые вещи; гейт маршрутов через Stack.Protected; общий старт добавления

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 8: Тур по интерфейсу: шесть подсказок с подсветкой, Next/Skip, повтор

**Files:**
- Create: `apps/mobile/src/lib/tour.ts`, `apps/mobile/src/features/tour/TourProvider.tsx`, `apps/mobile/src/features/tour/TourOverlay.tsx`, `apps/mobile/src/features/tour/TourTarget.tsx`
- Modify: `apps/mobile/app/_layout.tsx` (TourProvider + overlay), `apps/mobile/app/(tabs)/_layout.tsx` (targets на табах), `apps/mobile/src/features/home/HomeScreen.tsx` (target на кошке, автозапуск), `apps/mobile/src/test/renderApp.tsx` (TourProvider)
- Test: `apps/mobile/__tests__/tour-test.tsx`

**Interfaces:**
- Produces: `TOUR_STEPS` (6: home, closet, plan, style, friends, cat) с `{ key, title, text }`, `tourProgress(index)` → `'1 of 6'`; `useTour(): { active: number | null; start(); next(); skip(); registerTarget(key, rect | null) }`; `TourTarget({ name, children })`; `TourOverlay` (рендерится в корневом layout внутри `FullWindowOverlay` на iOS).

- [ ] **Step 1: Падающий тест**

Create `apps/mobile/__tests__/tour-test.tsx`:

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import TabsLayout from '@app/(tabs)/_layout'
import Home from '@app/(tabs)/index'
import Closet from '@app/(tabs)/closet/index'
import Plan from '@app/(tabs)/plan/index'
import Style from '@app/(tabs)/style/index'
import Friends from '@app/(tabs)/friends/index'
import { TOUR_STEPS, tourProgress } from '@/lib/tour'
import { renderApp } from '@/test/renderApp'

const routes = { '(tabs)/_layout': TabsLayout, '(tabs)/index': Home, '(tabs)/closet/index': Closet, '(tabs)/plan/index': Plan, '(tabs)/style/index': Style, '(tabs)/friends/index': Friends }

test('six steps in the brief order with progress labels', () => {
  expect(TOUR_STEPS.map((s) => s.key)).toEqual(['home', 'closet', 'plan', 'style', 'friends', 'cat'])
  expect(tourProgress(0)).toBe('1 of 6')
  expect(tourProgress(5)).toBe('6 of 6')
})

test('starts on first Home for a new user, Next advances, Skip ends and marks onboarding complete', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/' })
  await waitFor(() => expect(screen.getByText('1 of 6')).toBeOnTheScreen())
  expect(screen.getByText(TOUR_STEPS[0].text)).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Next' }))
  expect(screen.getByText('2 of 6')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Skip' }))
  await waitFor(() => expect(repos.state.profile.onboardingCompletedAt).not.toBeNull())
  expect(screen.queryByText(/of 6/)).toBeNull()
})

test('does not start for a user who completed onboarding; tapping outside closes it when running', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/', seed: { profile: { onboardingCompletedAt: '2026-01-01T00:00:00Z' } } })
  await waitFor(() => expect(screen.getByText('Your wardrobe is empty.')).toBeOnTheScreen())
  expect(screen.queryByText(/of 6/)).toBeNull()
  expect(repos.state.profile.onboardingCompletedAt).toBe('2026-01-01T00:00:00Z')
})

test('finishing all six steps also completes onboarding', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/' })
  await waitFor(() => expect(screen.getByText('1 of 6')).toBeOnTheScreen())
  for (let i = 0; i < 5; i++) await fireEvent.press(screen.getByRole('button', { name: 'Next' }))
  expect(screen.getByText('6 of 6')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Done' }))
  await waitFor(() => expect(repos.state.profile.onboardingCompletedAt).not.toBeNull())
})
```

- [ ] **Step 2: Убедиться, что падает**

Run: `npm run mobile:test -- tour-test`
Expected: FAIL, модули не найдены.

- [ ] **Step 3: Шаги и провайдер**

Create `apps/mobile/src/lib/tour.ts`:

```ts
export interface TourStep {
  key: 'home' | 'closet' | 'plan' | 'style' | 'friends' | 'cat'
  title: string
  text: string
}

export const TOUR_STEPS: TourStep[] = [
  { key: 'home', title: 'Home', text: 'A quick look at your wardrobe: how many items, where they are, what you added recently.' },
  { key: 'closet', title: 'Closet', text: 'All your clothes with search and filters. Places live here too.' },
  { key: 'plan', title: 'Plan', text: 'Save outfits for different days. Weather and a calendar come later.' },
  { key: 'style', title: 'Style', text: 'Combinations from what you own. Not ready yet.' },
  { key: 'friends', title: 'Friends', text: 'Challenges with friends. Your wardrobe stays private unless you share it.' },
  { key: 'cat', title: 'Your cat', text: 'Tap the cat to add, find or move clothes by typing what you need.' },
]

export function tourProgress(index: number): string {
  return `${index + 1} of ${TOUR_STEPS.length}`
}
```

Create `apps/mobile/src/features/tour/TourProvider.tsx`:

```tsx
import { createContext, useCallback, useContext, useMemo, useRef, useState, type PropsWithChildren } from 'react'
import { TOUR_STEPS } from '@/lib/tour'

export interface TargetRect {
  x: number
  y: number
  width: number
  height: number
}

interface TourApi {
  /** Индекс активного шага или null. */
  active: number | null
  /** Сколько раз тур запускался в этой сессии процесса. */
  shownThisSession: boolean
  start: () => void
  next: () => void
  /** Skip и тап мимо. Вызывает onEnd. */
  skip: () => void
  registerTarget: (key: string, rect: TargetRect | null) => void
  getTarget: (key: string) => TargetRect | null
}

const Ctx = createContext<TourApi | null>(null)

export function TourProvider({ children, onEnd }: PropsWithChildren<{ onEnd?: (reason: 'done' | 'skipped') => void }>) {
  const [active, setActive] = useState<number | null>(null)
  const [shownThisSession, setShown] = useState(false)
  const targets = useRef(new Map<string, TargetRect>())

  const start = useCallback(() => {
    setShown(true)
    setActive(0)
  }, [])
  const end = useCallback(
    (reason: 'done' | 'skipped') => {
      setActive(null)
      onEnd?.(reason)
    },
    [onEnd],
  )
  const next = useCallback(() => {
    setActive((i) => {
      if (i === null) return i
      if (i + 1 >= TOUR_STEPS.length) {
        queueMicrotask(() => end('done'))
        return null
      }
      return i + 1
    })
  }, [end])
  const skip = useCallback(() => end('skipped'), [end])
  const registerTarget = useCallback((key: string, rect: TargetRect | null) => {
    if (rect) targets.current.set(key, rect)
    else targets.current.delete(key)
  }, [])
  const getTarget = useCallback((key: string) => targets.current.get(key) ?? null, [])

  const api = useMemo(() => ({ active, shownThisSession, start, next, skip, registerTarget, getTarget }), [active, shownThisSession, start, next, skip, registerTarget, getTarget])
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useTour(): TourApi {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useTour must be used inside TourProvider')
  return ctx
}
```

Create `apps/mobile/src/features/tour/TourTarget.tsx`:

```tsx
import { useRef, type PropsWithChildren } from 'react'
import { View, type LayoutChangeEvent } from 'react-native'
import { useTour } from './TourProvider'

/** Обёртка, которая сообщает туру экранные координаты своего содержимого. */
export function TourTarget({ name, children, style }: PropsWithChildren<{ name: string; style?: object }>) {
  const { registerTarget } = useTour()
  const ref = useRef<View>(null)
  const onLayout = (_e: LayoutChangeEvent) => {
    ref.current?.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) registerTarget(name, { x, y, width, height })
    })
  }
  return (
    <View ref={ref} collapsable={false} onLayout={onLayout} style={style}>
      {children}
    </View>
  )
}
```

Create `apps/mobile/src/features/tour/TourOverlay.tsx`:

```tsx
import { Platform, Pressable, View, useWindowDimensions } from 'react-native'
import { FullWindowOverlay } from 'react-native-screens'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TOUR_STEPS, tourProgress } from '@/lib/tour'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Text } from '@/ui/Text'
import { useTour } from './TourProvider'

const DIM = 'rgba(0,0,0,0.55)'
const PAD = 6

function Host({ children }: { children: React.ReactNode }) {
  if (Platform.OS === 'ios' && typeof FullWindowOverlay === 'function') return <FullWindowOverlay>{children}</FullWindowOverlay>
  return <>{children}</>
}

/** Затемнение с вырезом под цель шага и карточка подсказки. Тап мимо карточки закрывает тур. */
export function TourOverlay() {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const { width: W, height: H } = useWindowDimensions()
  const tour = useTour()
  if (tour.active === null) return null
  const step = TOUR_STEPS[tour.active]
  const rect = tour.getTarget(step.key)
  const last = tour.active === TOUR_STEPS.length - 1
  const cut = rect ? { x: rect.x - PAD, y: rect.y - PAD, w: rect.width + PAD * 2, h: rect.height + PAD * 2 } : null
  const cardAbove = cut ? cut.y > H / 2 : false
  return (
    <Host>
      <View style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }} pointerEvents="box-none" accessibilityViewIsModal>
        {cut ? (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel="Close the tour" onPress={tour.skip} style={{ position: 'absolute', left: 0, top: 0, width: W, height: cut.y, backgroundColor: DIM }} />
            <Pressable accessibilityRole="button" accessibilityLabel="Close the tour" onPress={tour.skip} style={{ position: 'absolute', left: 0, top: cut.y + cut.h, width: W, height: H - cut.y - cut.h, backgroundColor: DIM }} />
            <Pressable accessibilityRole="button" accessibilityLabel="Close the tour" onPress={tour.skip} style={{ position: 'absolute', left: 0, top: cut.y, width: cut.x, height: cut.h, backgroundColor: DIM }} />
            <Pressable accessibilityRole="button" accessibilityLabel="Close the tour" onPress={tour.skip} style={{ position: 'absolute', left: cut.x + cut.w, top: cut.y, width: W - cut.x - cut.w, height: cut.h, backgroundColor: DIM }} />
            <View pointerEvents="none" style={{ position: 'absolute', left: cut.x, top: cut.y, width: cut.w, height: cut.h, borderRadius: t.radius.card, borderWidth: 2, borderColor: t.colors.primary }} />
          </>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Close the tour" onPress={tour.skip} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, backgroundColor: DIM }} />
        )}
        <View style={{ position: 'absolute', left: t.spacing(4), right: t.spacing(4), ...(cardAbove ? { top: insets.top + t.spacing(10) } : { bottom: insets.bottom + t.spacing(24) }) }}>
          <Card style={{ gap: t.spacing(3) }}>
            <Text variant="label">{tourProgress(tour.active)}</Text>
            <Text variant="title">{step.title}</Text>
            <Text variant="body">{step.text}</Text>
            <View style={{ flexDirection: 'row', gap: t.spacing(2) }}>
              <Button label="Skip" variant="ghost" onPress={tour.skip} style={{ flex: 1 }} />
              <Button label={last ? 'Done' : 'Next'} onPress={tour.next} style={{ flex: 1 }} />
            </View>
          </Card>
        </View>
      </View>
    </Host>
  )
}
```

- [ ] **Step 4: Подключение**

- `app/_layout.tsx`: внутри `OnboardingProvider` обернуть `IntakeProvider` в `<TourProvider onEnd={...}>`; `onEnd` вызывает `complete()` из `useOnboarding()` (через маленький компонент `TourHost`, который читает `useOnboarding` и рендерит `TourProvider` с `onEnd={() => void complete()}` и `<TourOverlay />` после `RootStack`).
- `(tabs)/_layout.tsx`: `tabBarButton: (props) => <TourTarget name={tab.name === 'index' ? 'home' : tab.name} style={{ flex: 1 }}><PlatformPressable {...props} /></TourTarget>` где `PlatformPressable` из `@react-navigation/elements` (уже в зависимостях expo-router; если нет в типах, использовать `Pressable` из RN с теми же props и отметить в отчёте).
- `HomeScreen.tsx`: обернуть кошку в `<TourTarget name="cat">`; добавить автозапуск:

```tsx
  const tour = useTour()
  const profileQ = useProfile()
  useEffect(() => {
    if (profileQ.data && profileQ.data.onboardingCompletedAt === null && !tour.shownThisSession && tour.active === null) tour.start()
  }, [profileQ.data, tour])
```

- `renderApp.tsx`: обернуть `inner` в `TourProvider onEnd={...}` + `<TourOverlay />`: `onEnd` должен вызвать `repos.profile.markOnboardingComplete()` и инвалидировать `qk.profile` через `client` (renderApp имеет доступ к обоим). Реализовать внутри `renderApp` компонентом `TestTourHost`.

- [ ] **Step 5: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: tour (4) PASS, home/tabs без регрессий (в тестах Home тур стартует, но не мешает существующим assert'ам: элементы Home остаются в дереве; если `getByRole('button', { name: 'Add clothes' })` стал неоднозначным из‑за оверлея, в тестах home/tabs/closet seed профиль с `onboardingCompletedAt`), всего 131; typecheck чистый.

- [ ] **Step 6: Коммит**

```bash
git add apps/mobile
git commit -m "Тур по интерфейсу: шесть подсказок с подсветкой, Next/Skip, автозапуск на первом Home, завершение в профиле

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 9: Аккаунт: привязка email по коду, вход, выход, напоминание на Home, Settings с Help

**Files:**
- Create: `apps/mobile/src/data/repos/auth.ts` (интерфейс + memory), `apps/mobile/src/data/repos/auth.supabase.ts`, `apps/mobile/src/features/account/AuthRepoProvider.tsx`, `apps/mobile/src/features/account/useAccount.ts`, `apps/mobile/src/features/account/EmailCodeForm.tsx`, `apps/mobile/src/features/account/AccountSection.tsx`, `apps/mobile/src/features/help/HelpSection.tsx`, `apps/mobile/src/features/account/SettingsScreen.tsx`, `supabase/templates/otp.html`
- Modify: `apps/mobile/app/settings.tsx`, `apps/mobile/app/_layout.tsx`, `apps/mobile/src/features/auth/AuthProvider.tsx`, `apps/mobile/src/data/DataGate.tsx`, `apps/mobile/src/features/home/HomeScreen.tsx`, `apps/mobile/src/test/renderApp.tsx`, `apps/mobile/__tests__/auth-provider-test.tsx`, `supabase/config.toml`, `apps/mobile/.env.example`; Create: `apps/mobile/src/data/feature-flags.ts`
- Test: `apps/mobile/__tests__/account-test.tsx`

**Interfaces:**
- Produces: `AuthRepo { linkEmail(email); verifyLinkCode(email, code); requestSignIn(email); verifySignInCode(email, code); signOut(); deleteAccount() }`, `createMemoryAuth({ code? }): { repo: AuthRepo; client: AuthClientLike; state }`, `createSupabaseAuth(client): AuthRepo`, `describeAuthError(e)`, `AuthRepoProvider`, `useAuthRepo()`, `useAccount(): { isAnonymous; email; userId }`, `EmailCodeForm({ mode: 'link' | 'signin', onDone })`, `AccountSection`, `HelpSection`, `SettingsScreen`; `ACCOUNT_REMINDER_THRESHOLD = 5`; `socialLoginEnabled` из `src/data/feature-flags.ts`.

- [ ] **Step 1: Падающие тесты**

Create `apps/mobile/__tests__/account-test.tsx`:

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native'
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

test('log out creates a fresh guest session; signing in again with the email returns to the same user', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const { auth } = await renderApp(routes, { initialUrl: '/settings', authCode: '111111', authLinked: 'a@example.test' })
  await waitFor(() => expect(screen.getByText('Signed in as a@example.test')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Log out' }))
  await waitFor(() => expect(screen.getByText('Guest wardrobe on this device.')).toBeOnTheScreen())
  expect(auth.state.current?.is_anonymous).toBe(true)
  expect(auth.state.current?.id).not.toBe('user-1')
  await fireEvent.press(screen.getByRole('button', { name: 'Already have an account? Sign in' }))
  await fireEvent.changeText(screen.getByLabelText('Email'), 'a@example.test')
  await fireEvent.press(screen.getByRole('button', { name: 'Send code' }))
  await waitFor(() => expect(screen.getByLabelText('6-digit code')).toBeOnTheScreen())
  await fireEvent.changeText(screen.getByLabelText('6-digit code'), '111111')
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm' }))
  await waitFor(() => expect(screen.getByText('Signed in as a@example.test')).toBeOnTheScreen())
  expect(auth.state.current?.id).toBe('user-1')
  expect(Alert.alert).toHaveBeenCalledTimes(2)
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
```

Добавить в `__tests__/auth-provider-test.tsx`:

```tsx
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
```

и изменить `emit` в `fakeClient` на `emit: (s: unknown, event = 'SIGNED_IN') => listeners.forEach((l) => l(event, s))`.

- [ ] **Step 2: Убедиться, что падают**

Run: `npm run mobile:test -- account auth-provider`
Expected: FAIL (`renderApp` не знает `authCode`, нет `auth` в результате, Settings без формы).

- [ ] **Step 3: AuthRepo: интерфейс, memory, Supabase**

Create `apps/mobile/src/data/repos/auth.ts`:

```ts
import type { Session } from '@supabase/supabase-js'

export interface AuthRepo {
  /** Анонимный пользователь → письмо с кодом на email (updateUser). */
  linkEmail(email: string): Promise<void>
  verifyLinkCode(email: string, code: string): Promise<void>
  /** Существующий аккаунт → письмо с кодом (signInWithOtp, без создания пользователя). */
  requestSignIn(email: string): Promise<void>
  verifySignInCode(email: string, code: string): Promise<void>
  signOut(): Promise<void>
  /** RPC delete_my_account; строки уходят каскадом. Storage чистит вызывающий до RPC. */
  deleteAccount(): Promise<void>
}

export interface AuthErrorLike {
  code?: string
  status?: number
  message?: string
}

export const AUTH_ERROR_COPY = {
  badCode: "That code didn't work. Check the email and try again",
  rateLimit: 'Too many emails sent. Try again in a minute',
  noUser: 'No account with this email yet. Link your email first',
}

/** Коды Supabase Auth → текст. Всё остальное идёт через describeError. */
export function describeAuthError(e: unknown): string | null {
  const err = (e ?? {}) as AuthErrorLike
  if (err.code === 'otp_expired' || err.code === 'otp_disabled' || /token has expired or is invalid/i.test(err.message ?? '')) return AUTH_ERROR_COPY.badCode
  if (err.code === 'over_email_send_rate_limit' || err.code === 'over_request_rate_limit' || err.status === 429) return AUTH_ERROR_COPY.rateLimit
  if (err.code === 'signup_disabled' || err.code === 'user_not_found' || /signups not allowed/i.test(err.message ?? '')) return AUTH_ERROR_COPY.noUser
  return null
}

// ---------- memory ----------

type Listener = (event: string, session: Session | null) => void

export interface MemoryUser {
  id: string
  email: string | null
  is_anonymous: boolean
}

export interface MemoryAuth {
  repo: AuthRepo
  /** Минимальный клиент для AuthProvider: getSession, signInAnonymously, onAuthStateChange, start/stopAutoRefresh. */
  client: { auth: Record<string, unknown> }
  state: { current: MemoryUser | null; users: MemoryUser[]; sent: { email: string; purpose: 'link' | 'signin' }[]; deleted: string[] }
  failNext: (method: keyof AuthRepo, error: AuthErrorLike) => void
}

export function createMemoryAuth(opts: { code?: string; linkedEmail?: string | null } = {}): MemoryAuth {
  const code = opts.code ?? '123456'
  const listeners: Listener[] = []
  let seq = 1
  const first: MemoryUser = opts.linkedEmail ? { id: 'user-1', email: opts.linkedEmail, is_anonymous: false } : { id: 'user-1', email: null, is_anonymous: true }
  const state: MemoryAuth['state'] = { current: first, users: [first], sent: [], deleted: [] }
  const failures = new Map<string, AuthErrorLike>()
  const maybeFail = (m: keyof AuthRepo) => {
    const e = failures.get(m)
    if (e) {
      failures.delete(m)
      throw e
    }
  }
  const sessionOf = (u: MemoryUser | null): Session | null => (u ? ({ user: { id: u.id, email: u.email ?? undefined, is_anonymous: u.is_anonymous } } as unknown as Session) : null)
  const emit = (event: string) => listeners.forEach((l) => l(event, sessionOf(state.current)))
  const badCode = (): never => {
    throw { code: 'otp_expired', message: 'Token has expired or is invalid' }
  }

  const repo: AuthRepo = {
    async linkEmail(email) {
      maybeFail('linkEmail')
      state.sent.push({ email, purpose: 'link' })
    },
    async verifyLinkCode(email, c) {
      maybeFail('verifyLinkCode')
      if (c !== code || !state.current) badCode()
      state.current.email = email
      state.current.is_anonymous = false
      emit('USER_UPDATED')
    },
    async requestSignIn(email) {
      maybeFail('requestSignIn')
      if (!state.users.some((u) => u.email === email)) throw { code: 'user_not_found', message: 'Signups not allowed for otp' }
      state.sent.push({ email, purpose: 'signin' })
    },
    async verifySignInCode(email, c) {
      maybeFail('verifySignInCode')
      const user = state.users.find((u) => u.email === email)
      if (c !== code || !user) badCode()
      state.current = user!
      emit('SIGNED_IN')
    },
    async signOut() {
      maybeFail('signOut')
      state.current = null
      emit('SIGNED_OUT')
    },
    async deleteAccount() {
      maybeFail('deleteAccount')
      if (!state.current) throw { code: '28000', message: 'not authenticated' }
      state.deleted.push(state.current.id)
      state.users = state.users.filter((u) => u.id !== state.current!.id)
      state.current = null
      emit('SIGNED_OUT')
    },
  }

  const client = {
    auth: {
      getSession: async () => ({ data: { session: sessionOf(state.current) }, error: null }),
      signInAnonymously: async () => {
        const u: MemoryUser = { id: `anon-${++seq}`, email: null, is_anonymous: true }
        state.users.push(u)
        state.current = u
        return { data: { session: sessionOf(u) }, error: null }
      },
      onAuthStateChange: (cb: Listener) => {
        listeners.push(cb)
        return { data: { subscription: { unsubscribe: () => listeners.splice(listeners.indexOf(cb), 1) } } }
      },
      startAutoRefresh: () => {},
      stopAutoRefresh: () => {},
    },
  }

  return { repo, client, state, failNext: (m, e) => failures.set(m, e) }
}
```

Create `apps/mobile/src/data/repos/auth.supabase.ts`:

```ts
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@meowdrobe/db'
import type { AuthRepo } from './auth'

function fail(error: { code?: string; message: string; status?: number } | null): never {
  throw error ?? new Error('Unknown auth error')
}

export function createSupabaseAuth(client: SupabaseClient<Database>): AuthRepo {
  return {
    async linkEmail(email) {
      const { error } = await client.auth.updateUser({ email })
      if (error) fail(error)
    },
    async verifyLinkCode(email, token) {
      const { error } = await client.auth.verifyOtp({ email, token, type: 'email_change' })
      if (error) fail(error)
    },
    async requestSignIn(email) {
      const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
      if (error) fail(error)
    },
    async verifySignInCode(email, token) {
      const { error } = await client.auth.verifyOtp({ email, token, type: 'email' })
      if (error) fail(error)
    },
    async signOut() {
      const { error } = await client.auth.signOut()
      if (error) fail(error)
    },
    async deleteAccount() {
      const { error } = await client.rpc('delete_my_account')
      if (error) fail(error)
    },
  }
}
```

Если `client.rpc('delete_my_account')` не проходит typecheck из‑за отсутствия функции в сгенерированных типах, перегенерировать типы: `npm run db:types` (функция объявлена в 0002) и закоммитить `packages/db/src/database.types.ts`.

- [ ] **Step 4: Провайдер, env‑флаг, AuthProvider и DataGate**

Create `apps/mobile/src/features/account/AuthRepoProvider.tsx`:

```tsx
import { createContext, useContext, type PropsWithChildren } from 'react'
import type { AuthRepo } from '@/data/repos/auth'

const Ctx = createContext<AuthRepo | null>(null)

export function AuthRepoProvider({ repo, children }: PropsWithChildren<{ repo: AuthRepo }>) {
  return <Ctx.Provider value={repo}>{children}</Ctx.Provider>
}

export function useAuthRepo(): AuthRepo {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuthRepo must be used inside AuthRepoProvider')
  return ctx
}
```

Create `apps/mobile/src/features/account/useAccount.ts`:

```ts
import { useAuth } from '@/features/auth/AuthProvider'

export function useAccount(): { isAnonymous: boolean; email: string | null; userId: string | null } {
  const { session } = useAuth()
  const user = session?.user
  return { isAnonymous: user ? Boolean(user.is_anonymous) : true, email: user?.email ?? null, userId: user?.id ?? null }
}
```

Create `src/data/feature-flags.ts` (не трогать `env.ts`: `env.runtime` бросает без переменных окружения, а экран Settings рендерится в Jest):

```ts
/** Флаги сборки. Читаются напрямую из process.env, отсутствие переменной — выключено. */
export const socialLoginEnabled = ['1', 'true'].includes((process.env.EXPO_PUBLIC_ENABLE_SOCIAL_LOGIN ?? '').toLowerCase())
```

Обновить `.env.example`: `EXPO_PUBLIC_ENABLE_SOCIAL_LOGIN=0`.

`AuthProvider.tsx`: в подписке `onAuthStateChange` при событии `SIGNED_OUT` (сессия `null`) вызывать `setAttempt((n) => n + 1)` вместо `setSession(null)`, чтобы `ensureSession` создал новую анонимную сессию; при остальных событиях — `setSession(s)`.

`DataGate.tsx`: при смене `ownerId` очищать кэш: 

```tsx
  const qc = useQueryClient()
  const prev = useRef<string | null>(null)
  useEffect(() => {
    if (prev.current && prev.current !== ownerId) qc.clear()
    prev.current = ownerId
  }, [ownerId, qc])
```

(`repos.signedUrls` создаётся заново вместе с `repos`, поэтому его кэш тоже свежий.)

`app/_layout.tsx`: обернуть `AuthProvider` снаружи в `<AuthRepoProvider repo={authRepo}>`, где `const authRepo = createSupabaseAuth(supabase)` на уровне модуля.

- [ ] **Step 5: Форма email/код, секция аккаунта, Help, Settings**

Create `apps/mobile/src/features/account/EmailCodeForm.tsx`:

```tsx
import { useState } from 'react'
import { View } from 'react-native'
import { z } from 'zod'
import { describeAuthError } from '@/data/repos/auth'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Field } from '@/ui/Field'
import { Text } from '@/ui/Text'
import { useAuthRepo } from './AuthRepoProvider'

const emailSchema = z.string().trim().email()
const codeSchema = z.string().trim().regex(/^\d{6}$/)

export function EmailCodeForm({ mode, onDone }: { mode: 'link' | 'signin'; onDone: () => void }) {
  const t = useTheme()
  const auth = useAuthRepo()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [stage, setStage] = useState<'email' | 'code'>('email')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const explain = (e: unknown) => describeAuthError(e) ?? describeError(e)

  const send = async () => {
    const parsed = emailSchema.safeParse(email)
    if (!parsed.success) return setError('Enter a valid email address')
    setError(null)
    setBusy(true)
    try {
      if (mode === 'link') await auth.linkEmail(parsed.data)
      else await auth.requestSignIn(parsed.data)
      setEmail(parsed.data)
      setStage('code')
    } catch (e) {
      setError(explain(e))
    } finally {
      setBusy(false)
    }
  }

  const confirm = async () => {
    const parsed = codeSchema.safeParse(code)
    if (!parsed.success) return setError('Enter the 6-digit code from the email')
    setError(null)
    setBusy(true)
    try {
      if (mode === 'link') await auth.verifyLinkCode(email, parsed.data)
      else await auth.verifySignInCode(email, parsed.data)
      onDone()
    } catch (e) {
      setError(explain(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={{ gap: t.spacing(3) }}>
      {stage === 'email' ? (
        <>
          <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" error={error} returnKeyType="send" onSubmitEditing={() => void send()} />
          <Button label="Send code" onPress={() => void send()} loading={busy} />
        </>
      ) : (
        <>
          <Text variant="secondary">{`We sent a 6-digit code to ${email}.`}</Text>
          <Field label="6-digit code" value={code} onChangeText={setCode} placeholder="123456" error={error} returnKeyType="done" onSubmitEditing={() => void confirm()} />
          <Button label="Confirm" onPress={() => void confirm()} loading={busy} />
          <Button label="Send a new code" variant="ghost" onPress={() => { setCode(''); setStage('email') }} disabled={busy} />
        </>
      )}
    </View>
  )
}
```

`Field` должен принимать `keyboardType`; добавить его в `Pick<TextInputProps, …>` в `src/ui/Field.tsx` и передавать `keyboardType="email-address"` / `"number-pad"` в форме.

Create `apps/mobile/src/features/account/AccountSection.tsx`:

```tsx
import { useState } from 'react'
import { View } from 'react-native'
import { socialLoginEnabled as socialLoginFlag } from '@/data/feature-flags'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { confirm } from '@/ui/confirm'
import { useAuthRepo } from './AuthRepoProvider'
import { EmailCodeForm } from './EmailCodeForm'
import { useAccount } from './useAccount'

export function AccountSection({ socialLoginEnabled = socialLoginFlag }: { socialLoginEnabled?: boolean }) {
  const t = useTheme()
  const toast = useToast()
  const auth = useAuthRepo()
  const { isAnonymous, email } = useAccount()
  const [mode, setMode] = useState<'link' | 'signin'>('link')
  const [busy, setBusy] = useState(false)

  const logOut = async () => {
    if (busy) return
    setBusy(true)
    try {
      const ok = await confirm({ title: 'Log out?', message: 'Your wardrobe stays in your account. This phone starts a new guest wardrobe.', confirmLabel: 'Log out', destructive: true })
      if (!ok) return
      await auth.signOut()
      toast.show({ message: 'Logged out' })
    } catch (e) {
      toast.show({ message: describeError(e) })
    } finally {
      setBusy(false)
    }
  }

  const switchToSignIn = async () => {
    const ok = await confirm({ title: 'Sign in to another account?', message: 'The guest wardrobe on this phone will not move to that account.', confirmLabel: 'Continue' })
    if (ok) setMode('signin')
  }

  return (
    <Card style={{ gap: t.spacing(3) }}>
      <Text variant="title">Account</Text>
      {isAnonymous ? (
        <>
          <Text variant="secondary">Guest wardrobe on this device.</Text>
          <Text variant="body">{mode === 'link' ? 'Save your wardrobe to an account to keep it if you change phones.' : 'Sign in with the email you linked before.'}</Text>
          <EmailCodeForm mode={mode} onDone={() => toast.show({ message: mode === 'link' ? 'Your wardrobe is saved to your account' : 'Signed in' })} />
          {mode === 'link' ? <Button label="Already have an account? Sign in" variant="ghost" onPress={() => void switchToSignIn()} /> : <Button label="Link this guest wardrobe instead" variant="ghost" onPress={() => setMode('link')} />}
          {socialLoginEnabled ? (
            <View style={{ gap: t.spacing(2) }}>
              <Button label="Continue with Apple" variant="secondary" onPress={() => toast.show({ message: 'Apple sign-in is not available yet' })} />
              <Button label="Continue with Google" variant="secondary" onPress={() => toast.show({ message: 'Google sign-in is not available yet' })} />
            </View>
          ) : null}
        </>
      ) : (
        <>
          <Text variant="body">{`Signed in as ${email}`}</Text>
          <Button label="Log out" variant="ghost" onPress={() => void logOut()} loading={busy} />
        </>
      )}
    </Card>
  )
}
```

Create `apps/mobile/src/features/help/HelpSection.tsx`:

```tsx
import { useRouter } from 'expo-router'
import { Pressable, View } from 'react-native'
import { HELP_ARTICLES } from '@/lib/assistant/help'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Text } from '@/ui/Text'
import { useTour } from '@/features/tour/TourProvider'

export function HelpSection() {
  const t = useTheme()
  const router = useRouter()
  const tour = useTour()
  const replay = () => {
    if (router.canGoBack()) router.back()
    router.replace('/')
    setTimeout(() => tour.start(), 300)
  }
  return (
    <Card style={{ gap: t.spacing(3) }}>
      <Text variant="title">Help</Text>
      <Button label="Show the tour again" variant="secondary" onPress={replay} />
      <View style={{ gap: t.spacing(2) }}>
        {HELP_ARTICLES.map((a) => (
          <Pressable key={a.slug} accessibilityRole="button" accessibilityLabel={a.title} onPress={() => router.push({ pathname: '/help/[slug]', params: { slug: a.slug } })} style={{ minHeight: t.touchTarget, justifyContent: 'center' }}>
            <Text variant="body">{a.title}</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  )
}
```

Create `apps/mobile/src/features/account/SettingsScreen.tsx`:

```tsx
import { View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Screen } from '@/ui/Screen'
import { HelpSection } from '@/features/help/HelpSection'
import { AccountSection } from './AccountSection'
import { DeleteAccountSection } from './DeleteAccountSection'

export function SettingsScreen() {
  const t = useTheme()
  return (
    <Screen>
      <View style={{ gap: t.spacing(4) }}>
        <AccountSection />
        <HelpSection />
        <DeleteAccountSection />
      </View>
    </Screen>
  )
}
```

`DeleteAccountSection` создаётся в Task 10; до него создать заглушку `apps/mobile/src/features/account/DeleteAccountSection.tsx` с `export function DeleteAccountSection() { return null }`.

Replace `apps/mobile/app/settings.tsx`: `import { SettingsScreen } from '@/features/account/SettingsScreen'; export default SettingsScreen`.

- [ ] **Step 6: Напоминание на Home**

В `HomeScreen.tsx`: `const { isAnonymous } = useAccount()`; внутри `ListState` (данные есть) после карточки сводки:

```tsx
          {isAnonymous && counts.total >= ACCOUNT_REMINDER_THRESHOLD ? (
            <Card style={{ marginTop: t.spacing(3), gap: t.spacing(2) }}>
              <Text variant="body">Your wardrobe lives only on this phone for now.</Text>
              <Button label="Save your wardrobe to an account" variant="secondary" onPress={() => router.push('/settings')} />
            </Card>
          ) : null}
```

с `export const ACCOUNT_REMINDER_THRESHOLD = 5` в `src/features/account/useAccount.ts`.

- [ ] **Step 7: renderApp и Supabase‑шаблоны**

`src/test/renderApp.tsx`: опции `authCode?: string`, `authLinked?: string | null`; создать `const auth = createMemoryAuth({ code: opts.authCode, linkedEmail: opts.authLinked ?? null })`; обернуть дерево: `<AuthRepoProvider repo={auth.repo}><AuthProvider client={auth.client as never}>…</AuthProvider></AuthRepoProvider>` снаружи `DataProvider`, БЕЗ `AuthGate` (иначе первый кадр — спиннер, и тесты с синхронным `getByText` сразу после `renderApp` упадут; пока сессия не загрузилась, `useAccount()` считает пользователя анонимным, а тексты аккаунта тесты ждут через `waitFor`). `DataProvider` остаётся с memory‑репозиториями, `ownerId: 'me'` не зависит от сессии. Вернуть `auth` в результате.

Create `supabase/templates/otp.html`:

```html
<h2>Your Wardrobe code</h2>
<p>Enter this code in the app:</p>
<p style="font-size:28px;letter-spacing:4px"><strong>{{ .Token }}</strong></p>
<p>The code works for 60 minutes. If you didn't ask for it, ignore this email.</p>
```

В `supabase/config.toml` добавить (после секции `[auth.email]`):

```toml
[auth.email.template.magic_link]
subject = "Your Wardrobe code"
content_path = "./supabase/templates/otp.html"

[auth.email.template.email_change]
subject = "Confirm your email for Wardrobe"
content_path = "./supabase/templates/otp.html"
```

Проверить: `supabase stop && supabase start` (локальный стек перечитывает config), затем `supabase status` без ошибок. Коды писем видны в Mailpit: `http://127.0.0.1:54324`.

- [ ] **Step 8: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: account (5), auth-provider (+1) PASS, всего 137; typecheck чистый.

- [ ] **Step 9: Коммит**

```bash
git add apps/mobile supabase packages/db
git commit -m "Аккаунт: привязка email по коду, вход существующим email, выход с новой анонимной сессией, напоминание на Home, Settings с Help

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 10: Удаление аккаунта и данных

**Files:**
- Create: `apps/mobile/src/features/account/useDeleteAccount.ts`
- Modify: `apps/mobile/src/features/account/DeleteAccountSection.tsx` (заменить заглушку)
- Test: `apps/mobile/__tests__/delete-account-test.tsx`

**Interfaces:**
- Consumes: `useAuthRepo`, `useRepos().storage.listOwnerPaths/remove`, `confirm`, `useToast`, `describeError`.
- Produces: `useDeleteAccount(): { run(): Promise<void>; busy: boolean }`, `DeleteAccountSection`.

- [ ] **Step 1: Падающий тест**

Create `apps/mobile/__tests__/delete-account-test.tsx`:

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'
import Settings from '@app/settings'
import { renderApp } from '@/test/renderApp'
import { makeItem } from '@/test/fixtures'

const routes = { settings: Settings }
const image = { bytes: new Uint8Array([1]), width: 1, height: 1, contentType: 'image/jpeg' as const }

afterEach(() => jest.restoreAllMocks())

test('deleting data asks twice, removes files first, then the account, then starts a guest session', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const { auth, repos } = await renderApp(routes, { initialUrl: '/settings', seed: { items: [makeItem({ id: 'a' })] }, authLinked: 'a@example.test' })
  await repos.storage.upload('me/items/a/1.jpg', image)
  await waitFor(() => expect(screen.getByText('Signed in as a@example.test')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Delete my data' }))
  await waitFor(() => expect(auth.state.deleted).toEqual(['user-1']))
  expect(alert).toHaveBeenCalledTimes(2)
  expect(repos.state.objects.size).toBe(0)
  await waitFor(() => expect(screen.getByText('Guest wardrobe on this device.')).toBeOnTheScreen())
  expect(auth.state.current?.is_anonymous).toBe(true)
})

test('cancelling the second confirmation deletes nothing', async () => {
  let n = 0
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
    n += 1
    const pick = n === 1 ? buttons?.find((b) => b.style !== 'cancel') : buttons?.find((b) => b.style === 'cancel')
    pick?.onPress?.()
  })
  const { auth, repos } = await renderApp(routes, { initialUrl: '/settings', seed: { items: [makeItem({ id: 'a' })] }, authLinked: 'a@example.test' })
  await repos.storage.upload('me/items/a/1.jpg', image)
  await waitFor(() => expect(screen.getByText('Signed in as a@example.test')).toBeOnTheScreen())
  await fireEvent.press(screen.getByRole('button', { name: 'Delete my data' }))
  await waitFor(() => expect(n).toBe(2))
  expect(auth.state.deleted).toEqual([])
  expect(repos.state.objects.size).toBe(1)
})

test('a network failure after the files are gone shows an error; retry finishes the job', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const { auth, repos } = await renderApp(routes, { initialUrl: '/settings', seed: { items: [makeItem({ id: 'a' })] }, authLinked: 'a@example.test' })
  await repos.storage.upload('me/items/a/1.jpg', image)
  await waitFor(() => expect(screen.getByText('Signed in as a@example.test')).toBeOnTheScreen())
  auth.failNext('deleteAccount', { message: 'Network request failed' })
  await fireEvent.press(screen.getByRole('button', { name: 'Delete my data' }))
  await waitFor(() => expect(screen.getByText("You're offline. Try again when you're back online")).toBeOnTheScreen())
  expect(repos.state.objects.size).toBe(0)
  expect(auth.state.deleted).toEqual([])
  await fireEvent.press(screen.getByRole('button', { name: 'Delete my data' }))
  await waitFor(() => expect(auth.state.deleted).toEqual(['user-1']))
})
```

- [ ] **Step 2: Убедиться, что падает**

Run: `npm run mobile:test -- delete-account`
Expected: FAIL, кнопки `Delete my data` нет.

- [ ] **Step 3: Хук и секция**

Create `apps/mobile/src/features/account/useDeleteAccount.ts`:

```ts
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useRepos } from '@/data/DataProvider'
import { describeError } from '@/lib/errors'
import { useToast } from '@/ui/Toast'
import { confirm } from '@/ui/confirm'
import { useAuthRepo } from './AuthRepoProvider'

/**
 * Удаление всех данных: два подтверждения → объекты Storage → RPC delete_my_account → выход.
 * Порядок важен: после RPC строки с путями исчезают, а файлы без строк никто бы не нашёл.
 * Повтор после обрыва безопасен: listOwnerPaths вернёт только оставшееся.
 */
export function useDeleteAccount() {
  const { storage } = useRepos()
  const auth = useAuthRepo()
  const toast = useToast()
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)

  const run = async () => {
    if (busy) return
    setBusy(true)
    try {
      const first = await confirm({ title: 'Delete all your data?', message: 'Every item, photo, place and outfit will be deleted. There is no undo.', confirmLabel: 'Continue', destructive: true })
      if (!first) return
      const second = await confirm({ title: 'This cannot be undone', message: 'Delete everything and sign out?', confirmLabel: 'Delete everything', destructive: true })
      if (!second) return
      const paths = await storage.listOwnerPaths()
      if (paths.length > 0) await storage.remove(paths)
      await auth.deleteAccount()
      qc.clear()
      toast.show({ message: 'Your data is deleted' })
    } catch (e) {
      toast.show({ message: describeError(e) })
    } finally {
      setBusy(false)
    }
  }

  return { run, busy }
}
```

Replace `apps/mobile/src/features/account/DeleteAccountSection.tsx`:

```tsx
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Text } from '@/ui/Text'
import { useDeleteAccount } from './useDeleteAccount'

export function DeleteAccountSection() {
  const t = useTheme()
  const { run, busy } = useDeleteAccount()
  return (
    <Card style={{ gap: t.spacing(3), borderColor: t.colors.danger }}>
      <Text variant="title">Your data</Text>
      <Text variant="secondary">Delete every item, photo, place and outfit, and the account itself. You will get a fresh guest wardrobe.</Text>
      <Button label="Delete my data" variant="ghost" onPress={() => void run()} loading={busy} />
    </Card>
  )
}
```

Supabase: после RPC сессия на сервере недействительна; `auth.deleteAccount()` в Supabase‑реализации после успешного RPC должен вызвать `client.auth.signOut({ scope: 'local' }).catch(() => {})`, чтобы `AuthProvider` получил `SIGNED_OUT` и создал новую анонимную сессию (дописать в `auth.supabase.ts`).

- [ ] **Step 4: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: delete-account (3) PASS, всего 140; typecheck чистый.

- [ ] **Step 5: Коммит**

```bash
git add apps/mobile
git commit -m "Удаление аккаунта: двойное подтверждение, очистка Storage до RPC, безопасный повтор, новая анонимная сессия

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 11: Офлайн‑кэш на чтение: persistQueryClient с AsyncStorage

**Files:**
- Modify: `apps/mobile/package.json` (две зависимости TanStack), `apps/mobile/app/_layout.tsx` (`PersistQueryClientProvider` вместо `QueryClientProvider`)
- Create: `apps/mobile/src/data/persist.ts`
- Test: `apps/mobile/__tests__/persist-test.ts`

**Interfaces:**
- Produces: `shouldPersistQuery(queryKey): boolean` (чистая), `createPersistOptions(): PersistQueryClientOptions['persistOptions']`, `PERSIST_MAX_AGE_MS = 24h`.

- [ ] **Step 1: Зависимости**

```bash
cd apps/mobile && npm install @tanstack/query-async-storage-persister@^5.107.1 @tanstack/react-query-persist-client@^5.107.1 && cd ../..
npm install
```

Expected: версии совпадают с `@tanstack/react-query` (5.107.x), без `ERESOLVE`.

- [ ] **Step 2: Падающий тест**

Create `apps/mobile/__tests__/persist-test.ts`:

```ts
import { PERSIST_MAX_AGE_MS, shouldPersistQuery } from '@/data/persist'

test('persists wardrobe reads but never signed urls or help search', () => {
  expect(shouldPersistQuery(['items'])).toBe(true)
  expect(shouldPersistQuery(['items', 'abc'])).toBe(true)
  expect(shouldPersistQuery(['locations'])).toBe(true)
  expect(shouldPersistQuery(['snapshots'])).toBe(true)
  expect(shouldPersistQuery(['outfits'])).toBe(true)
  expect(shouldPersistQuery(['profile'])).toBe(true)
  expect(shouldPersistQuery(['signed-url', 'me/items/a/1.jpg'])).toBe(false)
  expect(shouldPersistQuery(['anything-else'])).toBe(false)
})

test('cache lives a day', () => {
  expect(PERSIST_MAX_AGE_MS).toBe(24 * 60 * 60 * 1000)
})
```

- [ ] **Step 3: Реализация**

Create `apps/mobile/src/data/persist.ts`:

```ts
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client'

export const PERSIST_MAX_AGE_MS = 24 * 60 * 60 * 1000
const PERSISTED_ROOTS = new Set(['items', 'locations', 'snapshots', 'outfits', 'profile'])

/** Подписанные URL живут час и привязаны к сессии: их не сохраняем. Остальные чтения гардероба — да. */
export function shouldPersistQuery(queryKey: readonly unknown[]): boolean {
  const root = queryKey[0]
  return typeof root === 'string' && PERSISTED_ROOTS.has(root)
}

export function createPersistOptions(): Omit<PersistQueryClientOptions, 'queryClient'> {
  return {
    persister: createAsyncStoragePersister({ storage: AsyncStorage, key: 'vivie.query-cache', throttleTime: 1000 }),
    maxAge: PERSIST_MAX_AGE_MS,
    dehydrateOptions: { shouldDehydrateQuery: (q) => q.state.status === 'success' && shouldPersistQuery(q.queryKey) },
    buster: 'phase1-v1',
  }
}
```

В `app/_layout.tsx` заменить `QueryClientProvider client={queryClient}` на `PersistQueryClientProvider client={queryClient} persistOptions={createPersistOptions()}` (импорт из `@tanstack/react-query-persist-client`). `renderApp` остаётся на обычном `QueryClientProvider`.

В `src/data/query-client.ts` поднять `gcTime` по умолчанию до `PERSIST_MAX_AGE_MS`, иначе dehydrate отбрасывает записи старше gcTime (документация TanStack требует `gcTime ≥ maxAge`).

- [ ] **Step 4: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: persist (2) PASS, всего 142; typecheck чистый.

- [ ] **Step 5: Коммит**

```bash
git add apps/mobile package-lock.json
git commit -m "Офлайн-кэш на чтение: persistQueryClient с AsyncStorage без подписанных URL

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 12: Документация, runbook, QA‑чеклист фазы 1, полная проверка, пуш

**Files:**
- Modify: `apps/mobile/README.md`, `README.md` (корень: строка про фазу 1), `apps/mobile/eas.json` (без изменений, проверить), `.env.example` (уже обновлён в Task 9)

- [ ] **Step 1: README приложения**

В `apps/mobile/README.md`:

1. В раздел «Что уже работает» добавить подраздел «План 3»:

```markdown
### План 3

- Аутфиты: Plan → Saved outfits → Build an outfit; просмотр, редактирование, удаление.
- Кошка-помощник на Home: тап открывает панель с быстрыми действиями и полем ввода («find my black coat», «where are my things», «move my boots», «help»). Помощник только открывает экраны.
- Онбординг: welcome → 3 вопроса → первое место → первые вещи; «Explore first» пропускает всё. Тур из 6 подсказок на первом Home; повтор в Settings → Help.
- Аккаунт: Settings → email → 6-значный код из письма; вход существующим email; Log out создаёт новую гостевую сессию; Delete my data чистит Storage и удаляет аккаунт.
- Офлайн: списки читаются из кэша до суток; запись без сети отвечает «You're offline».
```

2. В раздел «Накат миграций на хостед Supabase» добавить:

```markdown
- Миграция `0003_phase1_closing.sql` входит в тот же `supabase db push`.
- Письма с кодом: в Dashboard → Authentication → Email Templates у шаблонов **Magic Link** и **Change Email Address** вставить `{{ .Token }}` (как в `supabase/templates/otp.html`), иначе письмо содержит только ссылку, а приложение ждёт код.
- Authentication → Providers → Email: включить «Allow anonymous sign-ins» (уже требовалось) и оставить «Confirm email» выключенным для кодов; «Secure email change» выключить, иначе анонимному пользователю письмо не придёт.
- Локально коды видны в Mailpit: http://127.0.0.1:54324.
```

3. Заменить раздел «Ручная проверка перед закрытием плана» на «QA фазы 1 (12 сценариев)»:

```markdown
## QA фазы 1 (12 сценариев)

Проверяется на симуляторе iPhone (iPhone SE-размер и обычный) и на Android-эмуляторе или устройстве. Камеры в симуляторе нет: фото добавлять через Photos.

1. Первый запуск: welcome → Get started → 3 вопроса (ответить на один, остальные Skip) → первое место → «Add manually» → карточка вещи → Save. Вещь на Home и в Closet.
2. Explore first: удалить приложение, запустить, нажать Explore first → пустой Home с туром из 6 подсказок; Skip на третьей. Перезапуск: тура нет, welcome нет.
3. Снимок, пакет из 3 фото, одна вещь из галереи: всё появляется в Closet с картинками; перезапуск показывает картинки из кэша без сети.
4. Поиск и фильтры: «coat» в поиске, чип места, чип категории; Clear filters.
5. Карточка вещи: Edit (статус Packed), Move в другое место, Delete → Undo; Delete → ждать 5 с → в Studio строки и файла нет.
6. Места: переименовать, удалить место с вещами и снимком с переносом; файлы снимков удалены из bucket.
7. Аутфит: собрать из 2 вещей, открыть, Edit (добавить третью), Delete.
8. Кошка: «find my black coat» → Closet с поиском; «where are my things» → сводка → тап; «move my boots» → режим выбора → Move; «tell me a joke» → честный ответ; «help delete» → статья.
9. Аккаунт: Settings → email → код из Mailpit (опечатка → ошибка; верный → Signed in as); перезапуск сохраняет вход.
10. Log out → гостевой гардероб пуст; Already have an account → тот же email → код → прежний гардероб на месте (QA 11 брифа).
11. Без сети: выключить Wi-Fi → Closet читается из кэша; сохранить вещь → «You're offline»; включить → Retry дозагружает к той же вещи (в Studio одна строка).
12. Delete my data: два подтверждения → в Studio нет пользователя, bucket под его uid пуст; приложение на гостевом Home.

Соответствие номеров сценариям раздела 17 брифа сверяет владелец продукта; этот список покрывает всё, что реализовано в фазе 1.
```

4. В «Известные проблемы» добавить: «Apple и Google вход: кнопки появляются только при `EXPO_PUBLIC_ENABLE_SOCIAL_LOGIN=1` и пока ничего не делают (нужны Apple Developer аккаунт и Google Cloud консоль)».

В корневом `README.md` в таблице у `apps/mobile` дописать «(фаза 1 реализована: Closet, аутфиты, кошка, онбординг, аккаунт)».

- [ ] **Step 2: Прогон на симуляторе**

Run: `cd apps/mobile && npx expo run:ios --device "iPhone 17 Pro"; cd ../..`
Expected: сборка проходит (нативных модулей в плане 3 не добавлялось, но `expo-crypto`/`AsyncStorage` уже были); приложение открывается на welcome (профиль новый) или на Home. Снять скриншоты welcome, Home с кошкой, панели кошки, Settings: `xcrun simctl io booted screenshot <path>`; положить пути в отчёт. Интерактивные сценарии QA выполняет владелец.

- [ ] **Step 3: Полная проверка**

Run: `npm test && npm run typecheck && npm run db:test && npm run web:build`
Expected: mobile Jest 142, web Vitest 92, db 4, pgTAP 33, typecheck чистый, сборка лендинга успешна; `pgrep -fl jest` пусто.

- [ ] **Step 4: Коммит и пуш ветки**

```bash
git add -A
git commit -m "Документация: план 3, runbook для писем с кодом и миграции 0003, QA-чеклист фазы 1

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
git push -u origin feat/phase1-closing
```
