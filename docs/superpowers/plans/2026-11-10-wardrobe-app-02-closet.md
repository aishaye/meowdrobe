# Wardrobe App, план 2 из 3: Closet (места, вещи, добавление фото, поиск, перенос)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Сделать Closet рабочим: места хранения, инвентарь вещей с фото, три способа добавления (одна вещь, групповой снимок, пакетный импорт), поиск и фильтры на клиенте, перенос между местами, удаление с Undo, и Home со сводкой.

**Architecture:** Слой данных по образцу `apps/web/lib/waitlist`: интерфейсы репозиториев + in‑memory реализация для тестов + Supabase‑реализация; репозитории и медиа‑адаптер (камера, галерея, сжатие) инжектируются через `DataProvider`, поэтому все экраны тестируются в Jest без устройства. Серверное состояние в TanStack Query с ключами из `src/data/query-keys.ts`; подписанные URL картинок кэшируются на 55 минут. Чистые функции поиска, путей Storage и размеров изображений живут в `src/lib` и покрыты юнит‑тестами. Экраны добавляются как маршруты expo-router поверх табов Плана 1; модальные потоки (`intake/choose`, `intake/review`, `item/move`) открываются как form sheets из корневого Stack.

**Tech Stack:** Expo SDK 58, expo-router, `@tanstack/react-query` 5, `@supabase/supabase-js` 2 (Postgres + Storage), `expo-image-picker`, `expo-image-manipulator`, `expo-file-system` (класс `File`), `expo-crypto`, `expo-image`, zod и константы из `@meowdrobe/db`, jest-expo + `@testing-library/react-native` 14 + `expo-router/testing-library`.

**Spec:** `docs/superpowers/specs/2026-11-09-wardrobe-app-phase1-design.md` (разделы 6, 7, 8, 9, 12, 14)

**Предыдущий план:** `docs/superpowers/plans/2026-11-09-wardrobe-app-01-foundation.md` выполнен и слит в main (коммит 394b455). Этот план опирается на его интерфейсы: `useTheme()`, `Text`, `Button`, `Card`, `EmptyState`, `Screen`, `AuthProvider`/`useAuth()`, `supabase`, `queryClient`, таблицы миграции `0002_wardrobe.sql`, константы `@meowdrobe/db`.

План 3 (аутфиты, кошка, онбординг, привязка email, удаление аккаунта, QA) пишется после этого плана.

## Global Constraints

- Node.js ≥ 24.3, Expo SDK 58; новые пакеты ставятся только `npx expo install` внутри `apps/mobile`.
- Все данные через репозитории из `src/data/repos`; экраны не импортируют `supabase` напрямую. Тесты экранов используют только in‑memory репозитории.
- Bucket `wardrobe` приватный. Пути объектов строго `{owner_id}/items/{item_id}/{image_id}.jpg` и `{owner_id}/snapshots/{snapshot_id}.jpg` (миграция 0002 проверяет первую папку `check`‑ограничением). Показ только через `createSignedUrls`, срок 3600 с, кэш в react-query 55 минут.
- `owner_id` клиент не передаёт: default `auth.uid()` в базе. Триггер `assert_same_owner` отклоняет чужие ссылки кодом `42501`.
- Фото сжимается до 1600 px по длинной стороне, JPEG, качество 0.8; оригинал не загружается. Bucket принимает только `image/jpeg`, `image/png`, `image/webp`, лимит 10 МБ.
- Категория обязательна, 8 значений из `CATEGORIES`; название необязательно (в сетке показывается метка категории). Имя места 1–60 символов после `trim`, уникально у владельца (`23505` → текст «You already have a place with this name»).
- Удаление вещи: мягкое (`archived_at`), Undo 5 секунд, затем физическое удаление строки и объектов Storage. Удаление места, снимка и множественные действия требуют подтверждения (`Alert.alert`).
- Поиск и фильтры только на клиенте по уже загруженному списку (порог пересмотра 2000 вещей).
- Все списки имеют четыре состояния: загрузка (скелет), пусто (текст + одно действие), ошибка (сообщение + «Retry»), данные. Любая ошибка Supabase превращается в тост; офлайн‑запись отвечает «You're offline. Try again when you're back online».
- Интерфейс не обещает распознавания одежды, рекомендаций и данных, которых нет. Тексты на английском, без слоганов. Разрешения камеры и галереи запрашиваются только в момент действия; GPS не используется.
- Касаемые цели ≥ 48 pt, тексты 16/14/12 из токенов темы, цвета только из `useTheme()`.
- Коммиты на русском языке, с trailer `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.
- Тесты Плана 1 (20 Jest, 92 Vitest, 4 db, 32 pgTAP) продолжают проходить; `tabs-test.tsx` обновляется только там, где меняются тексты Home/Closet.

## Review Focus

1. Загрузка фото оборвалась после того, как строка вещи уже создана: повтор «Retry» не создаёт вторую вещь, а дозагружает фото к той же. Тест в Task 8.
2. Пользователь нажал «Undo» на 4‑й секунде: вещь возвращается в сетку и физическое удаление не происходит; без Undo через 5 секунд строка и файлы удалены. Тест в Task 7.
3. Удаление места с вещами: вещи переезжают в выбранное место или становятся «без места», снимки места исчезают, а счётчики на Home и фильтр Closet сразу отражают это. Тест в Task 5.
4. Пользователь отказал в доступе к камере: приложение показывает тост с подсказкой открыть Settings и остаётся на экране выбора, а не падает и не висит. Тест в Task 8.
5. Закрытие пакетной очереди на 3‑й карточке из 12: подтверждённые 2 вещи сохранены, остальные отброшены только после подтверждения, повторное открытие очереди пустое. Тест в Task 10.

---

## Структура файлов

```
apps/mobile/
  app/
    _layout.tsx                      # + ToastProvider, DataGate, IntakeProvider, form sheets intake/choose, intake/review, item/move
    (tabs)/index.tsx                 # HomeScreen (без изменений, меняется сам HomeScreen)
    (tabs)/closet/index.tsx          # ClosetScreen (без изменений)
    (tabs)/closet/locations.tsx      # LocationsScreen
    (tabs)/closet/item/[id]/index.tsx   # ItemDetailScreen
    (tabs)/closet/item/[id]/edit.tsx    # ItemEditScreen
    (tabs)/closet/snapshot/[id].tsx     # SnapshotScreen
    intake/choose.tsx                # IntakeChooseScreen (form sheet)
    intake/review.tsx                # IntakeReviewScreen (form sheet)
    item/move.tsx                    # MoveScreen (form sheet)
  src/
    data/
      types.ts                       # доменные типы: Location, Item, ItemImage, Snapshot, Profile
      repos/types.ts                 # интерфейсы репозиториев, Media, Repos
      repos/memory.ts                # in-memory реализация + createMemoryRepos
      repos/mappers.ts               # строки Supabase → доменные типы (чистые функции)
      repos/supabase.ts              # Supabase-реализация + createSupabaseRepos
      media.expo.ts                  # камера, галерея, сжатие через expo-*
      DataProvider.tsx               # контекст репозиториев, useRepos()
      DataGate.tsx                   # строит Supabase-репозитории из сессии
      query-keys.ts
    lib/
      closet-query.ts                # filterItems, sortItems, countByLocation
      storage-paths.ts               # itemImagePath, snapshotPath
      image-size.ts                  # fitWithin
      errors.ts                      # describeError
      colors.ts                      # список цветов для чипов
    ui/
      Chip.tsx, Field.tsx, Toast.tsx, Skeleton.tsx, IconButton.tsx, confirm.ts, ListState.tsx
    features/
      locations/LocationsScreen.tsx, LocationSwitcher.tsx, useLocations.ts
      closet/ClosetScreen.tsx (переписывается), ItemCard.tsx, StorageImage.tsx, ItemDetailScreen.tsx,
             ItemEditScreen.tsx, ItemForm.tsx, MoveScreen.tsx, useItems.ts, useItemActions.ts, useSignedUrls.ts
      snapshots/SnapshotScreen.tsx, SnapshotShelf.tsx, useSnapshots.ts
      intake/IntakeProvider.tsx, IntakeChooseScreen.tsx, IntakeReviewScreen.tsx, saveItem.ts, useSaveItem.ts
      home/HomeScreen.tsx (переписывается)
    test/
      renderApp.tsx                  # renderRouter + все провайдеры + memory-репозитории
      fixtures.ts                    # makeLocation, makeItem, makeSnapshot, pickedImage
  __tests__/
    memory-repos-test.ts, closet-query-test.ts, storage-paths-test.ts, image-size-test.ts, errors-test.ts,
    mappers-test.ts, toast-test.tsx, locations-test.tsx, closet-test.tsx, home-test.tsx,
    item-detail-test.tsx, intake-single-test.tsx, snapshots-test.tsx, intake-batch-test.tsx, tabs-test.tsx (правка)
```

Правило для `__tests__`: jest-expo считает тестом любой файл в этой папке, поэтому вспомогательные модули лежат в `src/test/`, а не в `__tests__/`.

---

### Task 1: Доменные типы, интерфейсы репозиториев, in‑memory реализация, DataProvider

**Files:**
- Modify: `apps/mobile/package.json` (новые зависимости через `expo install`)
- Create: `apps/mobile/src/data/types.ts`, `apps/mobile/src/data/repos/types.ts`, `apps/mobile/src/data/repos/memory.ts`, `apps/mobile/src/data/DataProvider.tsx`, `apps/mobile/src/data/query-keys.ts`, `apps/mobile/src/test/fixtures.ts`
- Test: `apps/mobile/__tests__/memory-repos-test.ts`

**Interfaces:**
- Consumes: `Category`, `LocationKind`, `Availability`, `ItemSource` из `@meowdrobe/db`.
- Produces: типы `Location`, `Item`, `ItemImage`, `Snapshot`, `Profile`, `NewItem`, `ItemPatch`, `NewSnapshot`, `PickedImage`, `PreparedImage`, `PickResult`; интерфейсы `LocationsRepo`, `ItemsRepo`, `SnapshotsRepo`, `StorageRepo`, `ProfileRepo`, `Media`, `Repos`; `createMemoryRepos({ ownerId, seed?, media? }): MemoryRepos`; `DataProvider({ repos, children })`, `useRepos(): Repos`; `qk` (query keys); фикстуры `makeLocation`, `makeItem`, `makeSnapshot`, `pickedImage`.

- [ ] **Step 1: Установить зависимости**

```bash
cd apps/mobile
npx expo install expo-image-picker expo-image-manipulator expo-file-system expo-crypto
cd ../..
npm install
```

Expected: в `apps/mobile/package.json` появились `expo-image-picker ~58`, `expo-image-manipulator ~58`, `expo-file-system ~58`, `expo-crypto ~58`; `npm install` без `ERESOLVE`.

В `apps/mobile/app.json` в массив `plugins` добавить:

```json
["expo-image-picker", { "cameraPermission": "Take photos of your clothes to add them to your wardrobe.", "photosPermission": "Choose photos of your clothes to add them to your wardrobe." }]
```

- [ ] **Step 2: Доменные типы**

Create `apps/mobile/src/data/types.ts`:

```ts
import type { Availability, Category, ItemSource, LocationKind } from '@meowdrobe/db'

export interface Location {
  id: string
  name: string
  kind: LocationKind
  sortOrder: number
  createdAt: string
}

export interface ItemImage {
  id: string
  itemId: string
  storagePath: string
  width: number | null
  height: number | null
  sortOrder: number
}

export interface Item {
  id: string
  locationId: string | null
  name: string
  category: Category
  subcategory: string | null
  primaryColor: string | null
  brand: string | null
  notes: string | null
  tags: string[]
  availability: Availability
  source: ItemSource
  sourceSnapshotId: string | null
  favorite: boolean
  archivedAt: string | null
  createdAt: string
  updatedAt: string
  images: ItemImage[]
}

export interface Snapshot {
  id: string
  locationId: string
  storagePath: string
  width: number | null
  height: number | null
  note: string | null
  createdAt: string
}

export interface Profile {
  id: string
  currentLocationId: string | null
  onboardingCompletedAt: string | null
  preferences: Record<string, unknown>
}

/** Поля, которые заполняет пользователь при создании вещи. */
export interface NewItem {
  name: string
  category: Category
  primaryColor: string | null
  locationId: string | null
  brand: string | null
  notes: string | null
  source: ItemSource
  sourceSnapshotId: string | null
}

export type ItemPatch = Partial<Pick<Item, 'name' | 'category' | 'primaryColor' | 'locationId' | 'brand' | 'notes' | 'availability' | 'favorite'>>

export interface NewSnapshot {
  locationId: string
  storagePath: string
  width: number | null
  height: number | null
  note: string | null
}

export interface PickedImage {
  uri: string
  width: number
  height: number
}

export interface PreparedImage {
  bytes: Uint8Array
  width: number
  height: number
  contentType: 'image/jpeg'
}

export type PickResult = { status: 'ok'; images: PickedImage[] } | { status: 'cancelled' } | { status: 'denied' }
```

- [ ] **Step 3: Интерфейсы репозиториев**

Create `apps/mobile/src/data/repos/types.ts`:

```ts
import type { LocationKind } from '@meowdrobe/db'
import type { Item, ItemImage, ItemPatch, Location, NewItem, NewSnapshot, PickResult, PickedImage, PreparedImage, Profile, Snapshot } from '../types'

export interface LocationsRepo {
  list(): Promise<Location[]>
  create(input: { name: string; kind: LocationKind }): Promise<Location>
  rename(id: string, name: string): Promise<Location>
  /** Удаляет место. Вещи переезжают в `moveItemsTo` (null = без места); снимки места удаляются каскадом. */
  remove(id: string, moveItemsTo: string | null): Promise<void>
}

export interface ItemsRepo {
  /** Все неархивированные вещи владельца с картинками, новые первыми. */
  list(): Promise<Item[]>
  get(id: string): Promise<Item | null>
  create(input: NewItem): Promise<Item>
  update(id: string, patch: ItemPatch): Promise<Item>
  move(ids: string[], locationId: string | null): Promise<void>
  archive(id: string): Promise<void>
  restore(id: string): Promise<void>
  /** Физическое удаление строки (item_images уходят каскадом). Объекты Storage удаляет вызывающий. */
  remove(id: string): Promise<void>
  addImage(itemId: string, image: { id: string; storagePath: string; width: number | null; height: number | null }): Promise<ItemImage>
}

export interface SnapshotsRepo {
  list(): Promise<Snapshot[]>
  get(id: string): Promise<Snapshot | null>
  create(input: NewSnapshot & { id: string }): Promise<Snapshot>
  remove(id: string): Promise<void>
}

export interface StorageRepo {
  upload(path: string, image: PreparedImage): Promise<void>
  /** Подписанные URL на 3600 с. Пути, для которых URL получить не удалось, в ответе отсутствуют. */
  signedUrls(paths: string[]): Promise<Record<string, string>>
  remove(paths: string[]): Promise<void>
}

export interface ProfileRepo {
  get(): Promise<Profile>
  setCurrentLocation(locationId: string | null): Promise<void>
}

export interface Media {
  takePhoto(): Promise<PickResult>
  pickImages(max: number): Promise<PickResult>
  /** Сжимает до 1600 px по длинной стороне, JPEG 0.8. */
  prepare(image: PickedImage): Promise<PreparedImage>
}

export interface Repos {
  ownerId: string
  newId: () => string
  locations: LocationsRepo
  items: ItemsRepo
  snapshots: SnapshotsRepo
  storage: StorageRepo
  profile: ProfileRepo
  media: Media
}
```

- [ ] **Step 4: Фикстуры**

Create `apps/mobile/src/test/fixtures.ts`:

```ts
import type { Item, Location, PickedImage, Snapshot } from '@/data/types'

let seq = 0
const next = (p: string) => `${p}-${++seq}`

export function makeLocation(over: Partial<Location> = {}): Location {
  const id = over.id ?? next('loc')
  return { id, name: `Place ${id}`, kind: 'wardrobe', sortOrder: 0, createdAt: '2026-11-10T10:00:00.000Z', ...over }
}

export function makeItem(over: Partial<Item> = {}): Item {
  const id = over.id ?? next('item')
  return {
    id,
    locationId: null,
    name: '',
    category: 'tops',
    subcategory: null,
    primaryColor: null,
    brand: null,
    notes: null,
    tags: [],
    availability: 'available',
    source: 'photo',
    sourceSnapshotId: null,
    favorite: false,
    archivedAt: null,
    createdAt: `2026-11-10T10:00:${String(seq % 60).padStart(2, '0')}.000Z`,
    updatedAt: '2026-11-10T10:00:00.000Z',
    images: [],
    ...over,
  }
}

export function makeSnapshot(over: Partial<Snapshot> & { locationId: string }): Snapshot {
  const id = over.id ?? next('snap')
  return { id, storagePath: `me/snapshots/${id}.jpg`, width: 1600, height: 1200, note: null, createdAt: '2026-11-10T10:00:00.000Z', ...over }
}

export function pickedImage(over: Partial<PickedImage> = {}): PickedImage {
  return { uri: `file:///tmp/${next('photo')}.jpg`, width: 3000, height: 4000, ...over }
}
```

- [ ] **Step 5: Падающий тест in‑memory репозиториев**

Create `apps/mobile/__tests__/memory-repos-test.ts`:

```ts
import { createMemoryRepos } from '@/data/repos/memory'
import { makeItem, makeLocation, pickedImage } from '@/test/fixtures'

test('locations: create, unique name per owner, rename, list sorted by name', async () => {
  const r = createMemoryRepos({ ownerId: 'me' })
  const a = await r.locations.create({ name: 'Berlin apartment', kind: 'wardrobe' })
  await expect(r.locations.create({ name: 'berlin apartment ', kind: 'room' })).rejects.toMatchObject({ code: '23505' })
  await r.locations.create({ name: 'Suitcase', kind: 'suitcase' })
  await r.locations.rename(a.id, 'Home')
  expect((await r.locations.list()).map((l) => l.name)).toEqual(['Home', 'Suitcase'])
})

test('removing a location moves its items and drops its snapshots', async () => {
  const home = makeLocation({ id: 'home' })
  const bag = makeLocation({ id: 'bag' })
  const r = createMemoryRepos({
    ownerId: 'me',
    seed: { locations: [home, bag], items: [makeItem({ id: 'i1', locationId: 'home' }), makeItem({ id: 'i2', locationId: 'bag' })] },
  })
  await r.snapshots.create({ id: 's1', locationId: 'home', storagePath: 'me/snapshots/s1.jpg', width: 1, height: 1, note: null })
  await r.locations.remove('home', 'bag')
  const items = await r.items.list()
  expect(items.find((i) => i.id === 'i1')?.locationId).toBe('bag')
  expect(await r.snapshots.list()).toEqual([])
  expect((await r.locations.list()).map((l) => l.id)).toEqual(['bag'])
})

test('items: create returns defaults, archive hides from list, restore brings back, remove deletes', async () => {
  const r = createMemoryRepos({ ownerId: 'me' })
  const item = await r.items.create({ name: '', category: 'shoes', primaryColor: null, locationId: null, brand: null, notes: null, source: 'photo', sourceSnapshotId: null })
  expect(item.availability).toBe('available')
  expect(item.images).toEqual([])
  await r.items.archive(item.id)
  expect(await r.items.list()).toEqual([])
  expect((await r.items.get(item.id))?.archivedAt).not.toBeNull()
  await r.items.restore(item.id)
  expect((await r.items.list()).map((i) => i.id)).toEqual([item.id])
  await r.items.remove(item.id)
  expect(await r.items.get(item.id)).toBeNull()
})

test('items: list is newest first and move changes location for several ids', async () => {
  const r = createMemoryRepos({
    ownerId: 'me',
    seed: { items: [makeItem({ id: 'old', createdAt: '2026-01-01T00:00:00Z' }), makeItem({ id: 'new', createdAt: '2026-02-01T00:00:00Z' })] },
  })
  expect((await r.items.list()).map((i) => i.id)).toEqual(['new', 'old'])
  await r.items.move(['old', 'new'], 'loc-x')
  expect((await r.items.list()).every((i) => i.locationId === 'loc-x')).toBe(true)
})

test('storage: upload then signedUrls returns a url per uploaded path only', async () => {
  const r = createMemoryRepos({ ownerId: 'me' })
  await r.storage.upload('me/items/i1/img1.jpg', { bytes: new Uint8Array([1]), width: 10, height: 10, contentType: 'image/jpeg' })
  const urls = await r.storage.signedUrls(['me/items/i1/img1.jpg', 'me/items/i1/missing.jpg'])
  expect(Object.keys(urls)).toEqual(['me/items/i1/img1.jpg'])
  expect(urls['me/items/i1/img1.jpg']).toMatch(/^memory:\/\//)
  await r.storage.remove(['me/items/i1/img1.jpg'])
  expect(await r.storage.signedUrls(['me/items/i1/img1.jpg'])).toEqual({})
})

test('media: queued results and prepare scales to 1600 on the long side', async () => {
  const r = createMemoryRepos({ ownerId: 'me', media: { camera: [pickedImage({ width: 3000, height: 4000 })], library: 'denied' } })
  const shot = await r.media.takePhoto()
  expect(shot.status).toBe('ok')
  if (shot.status !== 'ok') throw new Error('unreachable')
  const prepared = await r.media.prepare(shot.images[0])
  expect([prepared.width, prepared.height]).toEqual([1200, 1600])
  expect(prepared.contentType).toBe('image/jpeg')
  expect(await r.media.takePhoto()).toEqual({ status: 'cancelled' })
  expect(await r.media.pickImages(20)).toEqual({ status: 'denied' })
})

test('newId is deterministic in memory', () => {
  const r = createMemoryRepos({ ownerId: 'me' })
  expect([r.newId(), r.newId()]).toEqual(['id-1', 'id-2'])
})
```

- [ ] **Step 6: Убедиться, что падает**

Run: `npm run mobile:test -- memory-repos`
Expected: FAIL, `Cannot find module '@/data/repos/memory'`.

- [ ] **Step 7: In‑memory реализация**

Create `apps/mobile/src/data/repos/memory.ts`:

```ts
import type { LocationKind } from '@meowdrobe/db'
import { fitWithin } from '@/lib/image-size'
import type { Item, ItemImage, ItemPatch, Location, NewItem, NewSnapshot, PickResult, PickedImage, PreparedImage, Profile, Snapshot } from '../types'
import type { ItemsRepo, LocationsRepo, Media, ProfileRepo, Repos, SnapshotsRepo, StorageRepo } from './types'

export interface MemorySeed {
  locations?: Location[]
  items?: Item[]
  snapshots?: Snapshot[]
  profile?: Partial<Profile>
}

export type MediaScript = PickedImage[] | 'denied'

export interface MemoryMediaOptions {
  /** Результаты по порядку вызовов takePhoto; когда очередь пуста, вызов возвращает cancelled. */
  camera?: MediaScript
  /** Результат pickImages: все картинки сразу (обрезаются до max). */
  library?: MediaScript
  /** Если задано, prepare для картинки с этим uri бросает ошибку `times` раз, затем работает. */
  failPrepareFor?: { uri: string; times: number; message?: string }
}

export interface MemoryRepos extends Repos {
  /** Снимок состояния для assert'ов в тестах. */
  state: { locations: Location[]; items: Item[]; snapshots: Snapshot[]; objects: Map<string, PreparedImage>; profile: Profile }
  /** Если задано, следующий вызов метода бросает ошибку (один раз). */
  failNext: (method: 'storage.upload' | 'items.create' | 'items.remove' | 'locations.create', message?: string) => void
}

export class DbError extends Error {
  constructor(public code: string, message: string) {
    super(message)
  }
}

const nowIso = () => new Date().toISOString()

export function createMemoryRepos(opts: { ownerId: string; seed?: MemorySeed; media?: MemoryMediaOptions }): MemoryRepos {
  const ownerId = opts.ownerId
  const state: MemoryRepos['state'] = {
    locations: [...(opts.seed?.locations ?? [])],
    items: (opts.seed?.items ?? []).map((i) => ({ ...i, images: [...i.images] })),
    snapshots: [...(opts.seed?.snapshots ?? [])],
    objects: new Map(),
    profile: { id: ownerId, currentLocationId: null, onboardingCompletedAt: null, preferences: {}, ...opts.seed?.profile },
  }
  let idSeq = 0
  const newId = () => `id-${++idSeq}`
  const failures = new Map<string, string>()
  const failNext: MemoryRepos['failNext'] = (method, message = `${method} failed`) => failures.set(method, message)
  const maybeFail = (method: string) => {
    const m = failures.get(method)
    if (m) {
      failures.delete(method)
      throw new Error(m)
    }
  }

  const locations: LocationsRepo = {
    async list() {
      return [...state.locations].sort((a, b) => a.name.localeCompare(b.name))
    },
    async create({ name, kind }) {
      maybeFail('locations.create')
      const clean = name.trim()
      if (state.locations.some((l) => l.name.toLowerCase() === clean.toLowerCase())) throw new DbError('23505', 'duplicate key value violates unique constraint')
      const loc: Location = { id: newId(), name: clean, kind: kind as LocationKind, sortOrder: state.locations.length, createdAt: nowIso() }
      state.locations.push(loc)
      return loc
    },
    async rename(id, name) {
      const clean = name.trim()
      if (state.locations.some((l) => l.id !== id && l.name.toLowerCase() === clean.toLowerCase())) throw new DbError('23505', 'duplicate key value violates unique constraint')
      const loc = state.locations.find((l) => l.id === id)
      if (!loc) throw new DbError('PGRST116', 'not found')
      loc.name = clean
      return { ...loc }
    },
    async remove(id, moveItemsTo) {
      for (const item of state.items) if (item.locationId === id) item.locationId = moveItemsTo
      state.snapshots = state.snapshots.filter((s) => s.locationId !== id)
      state.locations = state.locations.filter((l) => l.id !== id)
      if (state.profile.currentLocationId === id) state.profile.currentLocationId = null
    },
  }

  const byNewest = (a: Item, b: Item) => b.createdAt.localeCompare(a.createdAt)

  const items: ItemsRepo = {
    async list() {
      return state.items.filter((i) => !i.archivedAt).sort(byNewest).map((i) => ({ ...i, images: [...i.images] }))
    },
    async get(id) {
      const i = state.items.find((x) => x.id === id)
      return i ? { ...i, images: [...i.images] } : null
    },
    async create(input: NewItem) {
      maybeFail('items.create')
      const ts = nowIso()
      const item: Item = {
        id: newId(),
        locationId: input.locationId,
        name: input.name,
        category: input.category,
        subcategory: null,
        primaryColor: input.primaryColor,
        brand: input.brand,
        notes: input.notes,
        tags: [],
        availability: 'available',
        source: input.source,
        sourceSnapshotId: input.sourceSnapshotId,
        favorite: false,
        archivedAt: null,
        createdAt: ts,
        updatedAt: ts,
        images: [],
      }
      state.items.push(item)
      return { ...item }
    },
    async update(id, patch: ItemPatch) {
      const item = state.items.find((x) => x.id === id)
      if (!item) throw new DbError('PGRST116', 'not found')
      Object.assign(item, patch, { updatedAt: nowIso() })
      return { ...item, images: [...item.images] }
    },
    async move(ids, locationId) {
      for (const item of state.items) if (ids.includes(item.id)) item.locationId = locationId
    },
    async archive(id) {
      const item = state.items.find((x) => x.id === id)
      if (item) item.archivedAt = nowIso()
    },
    async restore(id) {
      const item = state.items.find((x) => x.id === id)
      if (item) item.archivedAt = null
    },
    async remove(id) {
      maybeFail('items.remove')
      state.items = state.items.filter((x) => x.id !== id)
    },
    async addImage(itemId, image) {
      const item = state.items.find((x) => x.id === itemId)
      if (!item) throw new DbError('PGRST116', 'not found')
      const img: ItemImage = { id: image.id, itemId, storagePath: image.storagePath, width: image.width, height: image.height, sortOrder: item.images.length }
      item.images.push(img)
      return img
    },
  }

  const snapshots: SnapshotsRepo = {
    async list() {
      return [...state.snapshots].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    },
    async get(id) {
      return state.snapshots.find((s) => s.id === id) ?? null
    },
    async create(input: NewSnapshot & { id: string }) {
      const snap: Snapshot = { ...input, createdAt: nowIso() }
      state.snapshots.push(snap)
      return snap
    },
    async remove(id) {
      state.snapshots = state.snapshots.filter((s) => s.id !== id)
      for (const item of state.items) if (item.sourceSnapshotId === id) item.sourceSnapshotId = null
    },
  }

  const storage: StorageRepo = {
    async upload(path, image) {
      maybeFail('storage.upload')
      state.objects.set(path, image)
    },
    async signedUrls(paths) {
      const out: Record<string, string> = {}
      for (const p of paths) if (state.objects.has(p)) out[p] = `memory://${p}?token=signed`
      return out
    },
    async remove(paths) {
      for (const p of paths) state.objects.delete(p)
    },
  }

  const profile: ProfileRepo = {
    async get() {
      return { ...state.profile }
    },
    async setCurrentLocation(locationId) {
      state.profile.currentLocationId = locationId
    },
  }

  const cameraQueue = Array.isArray(opts.media?.camera) ? [...opts.media.camera] : []
  let prepareFailuresLeft = opts.media?.failPrepareFor?.times ?? 0
  const media: Media = {
    async takePhoto(): Promise<PickResult> {
      if (opts.media?.camera === 'denied') return { status: 'denied' }
      const next = cameraQueue.shift()
      return next ? { status: 'ok', images: [next] } : { status: 'cancelled' }
    },
    async pickImages(max): Promise<PickResult> {
      const lib = opts.media?.library
      if (lib === 'denied') return { status: 'denied' }
      if (!lib || lib.length === 0) return { status: 'cancelled' }
      return { status: 'ok', images: lib.slice(0, max) }
    },
    async prepare(image): Promise<PreparedImage> {
      const f = opts.media?.failPrepareFor
      if (f && image.uri === f.uri && prepareFailuresLeft > 0) {
        prepareFailuresLeft -= 1
        throw new Error(f.message ?? 'Could not read this photo')
      }
      const size = fitWithin(image.width, image.height, 1600)
      return { bytes: new Uint8Array([0xff, 0xd8, 0xff]), width: size.width, height: size.height, contentType: 'image/jpeg' }
    },
  }

  return { ownerId, newId, locations, items, snapshots, storage, profile, media, state, failNext }
}
```

Create `apps/mobile/src/lib/image-size.ts` (нужен уже здесь; тест на него в Task 3):

```ts
/** Вписывает размер в квадрат `max` по длинной стороне, не увеличивая маленькие картинки. Целые пиксели. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const long = Math.max(width, height)
  if (long <= max || long === 0) return { width, height }
  const k = max / long
  return { width: Math.round(width * k), height: Math.round(height * k) }
}
```

- [ ] **Step 8: DataProvider и ключи запросов**

Create `apps/mobile/src/data/DataProvider.tsx`:

```tsx
import { createContext, useContext, type PropsWithChildren } from 'react'
import type { Repos } from './repos/types'

const ReposContext = createContext<Repos | null>(null)

export function DataProvider({ repos, children }: PropsWithChildren<{ repos: Repos }>) {
  return <ReposContext.Provider value={repos}>{children}</ReposContext.Provider>
}

export function useRepos(): Repos {
  const ctx = useContext(ReposContext)
  if (!ctx) throw new Error('useRepos must be used inside DataProvider')
  return ctx
}
```

Create `apps/mobile/src/data/query-keys.ts`:

```ts
export const qk = {
  locations: ['locations'] as const,
  items: ['items'] as const,
  item: (id: string) => ['items', id] as const,
  snapshots: ['snapshots'] as const,
  snapshot: (id: string) => ['snapshots', id] as const,
  profile: ['profile'] as const,
  signedUrls: (paths: string[]) => ['signed-urls', ...paths] as const,
}
```

- [ ] **Step 9: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: memory-repos (7) PASS, остальные 20 без регрессий, typecheck чистый.

- [ ] **Step 10: Коммит**

```bash
git add apps/mobile package-lock.json
git commit -m "Приложение: доменные типы, интерфейсы репозиториев, in-memory реализация и DataProvider

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 2: UI‑примитивы: Chip, Field, Toast, Skeleton, IconButton, ListState, confirm

**Files:**
- Create: `apps/mobile/src/ui/Chip.tsx`, `apps/mobile/src/ui/Field.tsx`, `apps/mobile/src/ui/Toast.tsx`, `apps/mobile/src/ui/Skeleton.tsx`, `apps/mobile/src/ui/IconButton.tsx`, `apps/mobile/src/ui/ListState.tsx`, `apps/mobile/src/ui/confirm.ts`, `apps/mobile/src/lib/errors.ts`
- Test: `apps/mobile/__tests__/toast-test.tsx`, `apps/mobile/__tests__/errors-test.ts`

**Interfaces:**
- Consumes: `useTheme()`, `Text`, `Button`.
- Produces: `Chip({ label, selected?, onPress, testID? })`, `Field({ label, value, onChangeText, placeholder?, error?, autoFocus?, multiline?, testID?, onSubmitEditing? })`, `ToastProvider`, `useToast(): { show(opts: ToastOptions): void }` где `ToastOptions = { message: string; action?: { label: string; onPress: () => void }; durationMs?: number; onTimeout?: () => void }`, `Skeleton({ height, width?, style? })`, `IconButton({ name, label, onPress, testID? })`, `ListState({ status, error, onRetry, empty, children })`, `confirm({ title, message, confirmLabel, destructive? }): Promise<boolean>`, `describeError(e: unknown): string`.

- [ ] **Step 1: Падающие тесты**

Create `apps/mobile/__tests__/errors-test.ts`:

```ts
import { describeError } from '@/lib/errors'

test('maps network failures to the offline copy', () => {
  expect(describeError(new TypeError('Network request failed'))).toBe("You're offline. Try again when you're back online")
})

test('maps unique violation on locations to a friendly text', () => {
  expect(describeError({ code: '23505', message: 'duplicate key value violates unique constraint "locations_owner_id_name_key"' })).toBe('You already have a place with this name')
})

test('maps a permission error to a short text and keeps unknown messages', () => {
  expect(describeError({ code: '42501', message: 'location does not belong to you' })).toBe("You don't have access to that")
  expect(describeError(new Error('Payload too large'))).toBe('Payload too large')
  expect(describeError('boom')).toBe('boom')
  expect(describeError(undefined)).toBe('Something went wrong')
})
```

Create `apps/mobile/__tests__/toast-test.tsx`:

```tsx
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Pressable, Text as RNText } from 'react-native'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { ToastProvider, useToast } from '@/ui/Toast'

function Trigger({ onTimeout, onUndo }: { onTimeout: () => void; onUndo: () => void }) {
  const toast = useToast()
  return (
    <Pressable onPress={() => toast.show({ message: 'Item deleted', action: { label: 'Undo', onPress: onUndo }, durationMs: 5000, onTimeout })}>
      <RNText>fire</RNText>
    </Pressable>
  )
}

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

test('shows a toast, runs onTimeout after duration and hides', () => {
  const onTimeout = jest.fn()
  render(
    <ThemeProvider>
      <ToastProvider>
        <Trigger onTimeout={onTimeout} onUndo={() => {}} />
      </ToastProvider>
    </ThemeProvider>,
  )
  fireEvent.press(screen.getByText('fire'))
  expect(screen.getByText('Item deleted')).toBeOnTheScreen()
  act(() => jest.advanceTimersByTime(5000))
  expect(onTimeout).toHaveBeenCalledTimes(1)
  expect(screen.queryByText('Item deleted')).toBeNull()
})

test('pressing the action cancels the timeout', () => {
  const onTimeout = jest.fn()
  const onUndo = jest.fn()
  render(
    <ThemeProvider>
      <ToastProvider>
        <Trigger onTimeout={onTimeout} onUndo={onUndo} />
      </ToastProvider>
    </ThemeProvider>,
  )
  fireEvent.press(screen.getByText('fire'))
  fireEvent.press(screen.getByRole('button', { name: 'Undo' }))
  expect(onUndo).toHaveBeenCalledTimes(1)
  act(() => jest.advanceTimersByTime(6000))
  expect(onTimeout).not.toHaveBeenCalled()
  expect(screen.queryByText('Item deleted')).toBeNull()
})
```

- [ ] **Step 2: Убедиться, что падают**

Run: `npm run mobile:test -- toast errors`
Expected: FAIL, модули не найдены.

- [ ] **Step 3: describeError**

Create `apps/mobile/src/lib/errors.ts`:

```ts
export const OFFLINE_COPY = "You're offline. Try again when you're back online"

interface ErrorLike {
  code?: string
  message?: string
}

/** Превращает любую ошибку (Error, объект Supabase/PostgREST, строку) в короткий текст для тоста. */
export function describeError(e: unknown): string {
  if (e === null || e === undefined) return 'Something went wrong'
  if (typeof e === 'string') return e
  const err = e as ErrorLike
  const message = typeof err.message === 'string' ? err.message : ''
  if (/network request failed|failed to fetch|network error/i.test(message)) return OFFLINE_COPY
  if (err.code === '23505') {
    if (/locations/.test(message)) return 'You already have a place with this name'
    return 'This already exists'
  }
  if (err.code === '42501') return "You don't have access to that"
  if (err.code === '23514') return 'Some of the values are not allowed'
  return message || 'Something went wrong'
}
```

- [ ] **Step 4: Компоненты**

Create `apps/mobile/src/ui/Chip.tsx`:

```tsx
import { Pressable } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from './Text'

export interface ChipProps {
  label: string
  selected?: boolean
  onPress: () => void
  testID?: string
}

export function Chip({ label, selected = false, onPress, testID }: ChipProps) {
  const t = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      testID={testID}
      hitSlop={6}
      style={({ pressed }) => ({
        minHeight: 36,
        paddingHorizontal: t.spacing(3),
        borderRadius: t.radius.chip,
        borderWidth: 1,
        borderColor: selected ? t.colors.primary : t.colors.border,
        backgroundColor: selected ? t.colors.primarySoft : t.colors.surface,
        justifyContent: 'center',
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text variant="secondary" style={{ color: selected ? t.colors.primaryStrong : t.colors.text }}>{label}</Text>
    </Pressable>
  )
}
```

Create `apps/mobile/src/ui/Field.tsx`:

```tsx
import { TextInput, View, type TextInputProps } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from './Text'

export interface FieldProps extends Pick<TextInputProps, 'value' | 'onChangeText' | 'placeholder' | 'autoFocus' | 'multiline' | 'onSubmitEditing' | 'returnKeyType' | 'autoCapitalize'> {
  label: string
  error?: string | null
  testID?: string
}

export function Field({ label, error, testID, multiline, ...input }: FieldProps) {
  const t = useTheme()
  return (
    <View style={{ gap: t.spacing(1) }}>
      <Text variant="label">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        testID={testID}
        multiline={multiline}
        placeholderTextColor={t.colors.textSecondary}
        style={{
          minHeight: multiline ? 88 : t.touchTarget,
          paddingHorizontal: t.spacing(3),
          paddingVertical: t.spacing(2),
          borderRadius: t.radius.field,
          borderWidth: 1,
          borderColor: error ? t.colors.danger : t.colors.border,
          backgroundColor: t.colors.surface,
          color: t.colors.text,
          fontFamily: t.typography.body.fontFamily,
          fontSize: t.typography.body.fontSize,
          textAlignVertical: multiline ? 'top' : 'center',
        }}
        {...input}
      />
      {error ? <Text variant="secondary" style={{ color: t.colors.danger }}>{error}</Text> : null}
    </View>
  )
}
```

Create `apps/mobile/src/ui/Toast.tsx`:

```tsx
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react'
import { Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from './Text'

export interface ToastOptions {
  message: string
  action?: { label: string; onPress: () => void }
  /** По умолчанию 3000 мс; для Undo передавать 5000. */
  durationMs?: number
  /** Вызывается, когда тост закрылся по таймеру (не по действию). */
  onTimeout?: () => void
}

interface ToastApi {
  show: (opts: ToastOptions) => void
}

const ToastContext = createContext<ToastApi | null>(null)

interface Active extends ToastOptions {
  key: number
}

export function ToastProvider({ children }: PropsWithChildren) {
  const [active, setActive] = useState<Active | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const seq = useRef(0)

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }, [])

  const show = useCallback(
    (opts: ToastOptions) => {
      clear()
      const key = ++seq.current
      setActive({ ...opts, key })
      timer.current = setTimeout(() => {
        timer.current = null
        setActive((cur) => (cur?.key === key ? null : cur))
        opts.onTimeout?.()
      }, opts.durationMs ?? 3000)
    },
    [clear],
  )

  useEffect(() => clear, [clear])

  const api = useMemo(() => ({ show }), [show])
  return (
    <ToastContext.Provider value={api}>
      {children}
      {active ? <ToastView toast={active} onAction={() => { clear(); setActive(null); active.action?.onPress() }} /> : null}
    </ToastContext.Provider>
  )
}

function ToastView({ toast, onAction }: { toast: Active; onAction: () => void }) {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <View
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
      style={{ position: 'absolute', left: t.spacing(4), right: t.spacing(4), bottom: insets.bottom + 72 }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: t.spacing(3),
          backgroundColor: t.colors.text,
          borderRadius: t.radius.card,
          paddingHorizontal: t.spacing(4),
          paddingVertical: t.spacing(3),
          shadowColor: '#000',
          shadowOpacity: 0.15,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
          elevation: 4,
        }}
      >
        <Text variant="body" style={{ color: t.colors.surface, flex: 1 }}>{toast.message}</Text>
        {toast.action ? (
          <Pressable accessibilityRole="button" accessibilityLabel={toast.action.label} onPress={onAction} hitSlop={8} style={{ minHeight: 36, justifyContent: 'center' }}>
            <Text variant="body" style={{ color: t.colors.primarySoft, fontFamily: t.typography.title.fontFamily }}>{toast.action.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  )
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}
```

Create `apps/mobile/src/ui/Skeleton.tsx`:

```tsx
import { View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'

export function Skeleton({ height, width, style }: { height: number; width?: number | `${number}%`; style?: StyleProp<ViewStyle> }) {
  const t = useTheme()
  return <View accessibilityLabel="Loading" style={[{ height, width: width ?? '100%', borderRadius: t.radius.card, backgroundColor: t.colors.primarySoft }, style]} />
}
```

Create `apps/mobile/src/ui/IconButton.tsx`:

```tsx
import { Ionicons } from '@expo/vector-icons'
import { Pressable } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'

type IconName = keyof typeof Ionicons.glyphMap

export function IconButton({ name, label, onPress, testID }: { name: IconName; label: string; onPress: () => void; testID?: string }) {
  const t = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      testID={testID}
      hitSlop={8}
      style={({ pressed }) => ({ width: t.touchTarget, height: t.touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: t.radius.chip, opacity: pressed ? 0.7 : 1 })}
    >
      <Ionicons name={name} size={22} color={t.colors.text} />
    </Pressable>
  )
}
```

Create `apps/mobile/src/ui/ListState.tsx`:

```tsx
import type { PropsWithChildren, ReactNode } from 'react'
import { View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from './Button'
import { Skeleton } from './Skeleton'
import { Text } from './Text'

export type ListStatus = 'pending' | 'error' | 'empty' | 'ready'

/**
 * Четыре состояния списка из спеки §12. `empty` — готовый ReactNode (обычно EmptyState),
 * `children` рендерятся только в состоянии `ready`.
 */
export function ListState({ status, error, onRetry, empty, children, skeletonRows = 3 }: PropsWithChildren<{ status: ListStatus; error?: string | null; onRetry: () => void; empty: ReactNode; skeletonRows?: number }>) {
  const t = useTheme()
  if (status === 'pending') {
    return (
      <View style={{ gap: t.spacing(3) }} testID="list-loading">
        {Array.from({ length: skeletonRows }, (_, i) => (
          <Skeleton key={i} height={72} />
        ))}
      </View>
    )
  }
  if (status === 'error') {
    return (
      <View style={{ gap: t.spacing(3), alignItems: 'center', padding: t.spacing(4) }}>
        <Text variant="title" style={{ textAlign: 'center' }}>Couldn't load this</Text>
        <Text variant="secondary" style={{ textAlign: 'center' }}>{error ?? 'Something went wrong'}</Text>
        <Button label="Retry" variant="secondary" onPress={onRetry} />
      </View>
    )
  }
  if (status === 'empty') return <>{empty}</>
  return <>{children}</>
}

export function listStatus(q: { isPending: boolean; isError: boolean }, count: number): ListStatus {
  if (q.isPending) return 'pending'
  if (q.isError) return 'error'
  return count === 0 ? 'empty' : 'ready'
}
```

Create `apps/mobile/src/ui/confirm.ts`:

```ts
import { Alert } from 'react-native'

/** Нативное подтверждение. Resolve true только по кнопке подтверждения. */
export function confirm(opts: { title: string; message?: string; confirmLabel: string; destructive?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(opts.title, opts.message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: opts.confirmLabel, style: opts.destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) })
  })
}
```

В тестах подтверждение эмулируется так (используется в Task 5, 7, 10):

```ts
jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
```

- [ ] **Step 5: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: toast (2), errors (3) PASS; всего 32; typecheck чистый.

- [ ] **Step 6: Коммит**

```bash
git add apps/mobile
git commit -m "Приложение: Chip, Field, Toast с действием и таймером, Skeleton, IconButton, ListState, confirm, describeError

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 3: Чистые функции: поиск и фильтры, пути Storage, размеры, цвета

**Files:**
- Create: `apps/mobile/src/lib/closet-query.ts`, `apps/mobile/src/lib/storage-paths.ts`, `apps/mobile/src/lib/colors.ts`
- Keep: `apps/mobile/src/lib/image-size.ts` (из Task 1)
- Test: `apps/mobile/__tests__/closet-query-test.ts`, `apps/mobile/__tests__/storage-paths-test.ts`, `apps/mobile/__tests__/image-size-test.ts`

**Interfaces:**
- Produces: `ClosetFilter { query: string; locationId: 'all' | 'unplaced' | string; category: 'all' | Category }`, `EMPTY_FILTER`, `filterItems(items, filter): Item[]`, `sortItems(items): Item[]`, `countByLocation(items): { total: number; byLocation: Record<string, number>; unplaced: number }`, `itemImagePath(ownerId, itemId, imageId)`, `snapshotPath(ownerId, snapshotId)`, `fitWithin`, `COLORS`, `COLOR_LABELS`, `colorLabel(slug)`.

- [ ] **Step 1: Падающие тесты**

Create `apps/mobile/__tests__/closet-query-test.ts`:

```ts
import { EMPTY_FILTER, countByLocation, filterItems, sortItems } from '@/lib/closet-query'
import { makeItem } from '@/test/fixtures'

const items = [
  makeItem({ id: 'coat', name: 'Black coat', category: 'outerwear', brand: 'COS', locationId: 'home', createdAt: '2026-01-03T00:00:00Z' }),
  makeItem({ id: 'tee', name: '', category: 'tops', tags: ['white', 'basic'], locationId: 'home', createdAt: '2026-01-02T00:00:00Z' }),
  makeItem({ id: 'boots', name: 'Chelsea boots', category: 'shoes', subcategory: 'boots', locationId: 'bag', createdAt: '2026-01-04T00:00:00Z' }),
  makeItem({ id: 'loose', name: 'Scarf', category: 'accessories', locationId: null, createdAt: '2026-01-01T00:00:00Z' }),
]

test('empty filter returns everything newest first', () => {
  expect(filterItems(items, EMPTY_FILTER).map((i) => i.id)).toEqual(['boots', 'coat', 'tee', 'loose'])
})

test('query matches name, brand, subcategory, tags and category label, case-insensitively, all tokens required', () => {
  expect(filterItems(items, { ...EMPTY_FILTER, query: 'cos' }).map((i) => i.id)).toEqual(['coat'])
  expect(filterItems(items, { ...EMPTY_FILTER, query: 'BOOTS' }).map((i) => i.id)).toEqual(['boots'])
  expect(filterItems(items, { ...EMPTY_FILTER, query: 'white basic' }).map((i) => i.id)).toEqual(['tee'])
  expect(filterItems(items, { ...EMPTY_FILTER, query: 'white blue' })).toEqual([])
  expect(filterItems(items, { ...EMPTY_FILTER, query: 'tops' }).map((i) => i.id)).toEqual(['tee'])
  expect(filterItems(items, { ...EMPTY_FILTER, query: '   ' })).toHaveLength(4)
})

test('location and category filters combine with the query', () => {
  expect(filterItems(items, { ...EMPTY_FILTER, locationId: 'home' }).map((i) => i.id)).toEqual(['coat', 'tee'])
  expect(filterItems(items, { ...EMPTY_FILTER, locationId: 'unplaced' }).map((i) => i.id)).toEqual(['loose'])
  expect(filterItems(items, { ...EMPTY_FILTER, locationId: 'home', category: 'tops' }).map((i) => i.id)).toEqual(['tee'])
  expect(filterItems(items, { query: 'coat', locationId: 'bag', category: 'all' })).toEqual([])
})

test('sortItems is stable newest first and does not mutate', () => {
  const copy = [...items]
  const sorted = sortItems(copy)
  expect(sorted.map((i) => i.id)).toEqual(['boots', 'coat', 'tee', 'loose'])
  expect(copy.map((i) => i.id)).toEqual(['coat', 'tee', 'boots', 'loose'])
})

test('countByLocation counts total, per location and unplaced', () => {
  expect(countByLocation(items)).toEqual({ total: 4, byLocation: { home: 2, bag: 1 }, unplaced: 1 })
})
```

Create `apps/mobile/__tests__/storage-paths-test.ts`:

```ts
import { itemImagePath, snapshotPath } from '@/lib/storage-paths'

test('paths start with the owner folder as the migration requires', () => {
  expect(itemImagePath('u1', 'i1', 'img1')).toBe('u1/items/i1/img1.jpg')
  expect(snapshotPath('u1', 's1')).toBe('u1/snapshots/s1.jpg')
})

test('rejects ids with slashes to keep the folder layout intact', () => {
  expect(() => itemImagePath('u1', 'a/b', 'img')).toThrow(/invalid id/)
  expect(() => snapshotPath('u1/..', 's1')).toThrow(/invalid id/)
})
```

Create `apps/mobile/__tests__/image-size-test.ts`:

```ts
import { fitWithin } from '@/lib/image-size'

test('scales the long side down to max and keeps the ratio', () => {
  expect(fitWithin(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 })
  expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 })
})

test('does not upscale small images and tolerates zero', () => {
  expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 })
  expect(fitWithin(0, 0, 1600)).toEqual({ width: 0, height: 0 })
})
```

- [ ] **Step 2: Убедиться, что падают**

Run: `npm run mobile:test -- closet-query storage-paths image-size`
Expected: closet-query и storage-paths FAIL (модули не найдены), image-size PASS (модуль создан в Task 1).

- [ ] **Step 3: Реализация**

Create `apps/mobile/src/lib/closet-query.ts`:

```ts
import { CATEGORY_LABELS, type Category } from '@meowdrobe/db'
import type { Item } from '@/data/types'

export interface ClosetFilter {
  query: string
  locationId: 'all' | 'unplaced' | string
  category: 'all' | Category
}

export const EMPTY_FILTER: ClosetFilter = { query: '', locationId: 'all', category: 'all' }

function haystack(item: Item): string {
  return [item.name, item.brand ?? '', item.subcategory ?? '', ...item.tags, CATEGORY_LABELS[item.category], item.category].join(' ').toLowerCase()
}

export function sortItems(items: Item[]): Item[] {
  return [...items].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
}

/** Поиск по подстрокам: каждое слово запроса должно встретиться в name, brand, subcategory, tags или метке категории. */
export function filterItems(items: Item[], filter: ClosetFilter): Item[] {
  const tokens = filter.query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const out = items.filter((item) => {
    if (filter.locationId === 'unplaced' && item.locationId !== null) return false
    if (filter.locationId !== 'all' && filter.locationId !== 'unplaced' && item.locationId !== filter.locationId) return false
    if (filter.category !== 'all' && item.category !== filter.category) return false
    if (tokens.length === 0) return true
    const hay = haystack(item)
    return tokens.every((tok) => hay.includes(tok))
  })
  return sortItems(out)
}

export function countByLocation(items: Item[]): { total: number; byLocation: Record<string, number>; unplaced: number } {
  const byLocation: Record<string, number> = {}
  let unplaced = 0
  for (const item of items) {
    if (item.locationId === null) unplaced += 1
    else byLocation[item.locationId] = (byLocation[item.locationId] ?? 0) + 1
  }
  return { total: items.length, byLocation, unplaced }
}
```

Create `apps/mobile/src/lib/storage-paths.ts`:

```ts
const SAFE = /^[A-Za-z0-9_-]+$/

function assertId(id: string): string {
  if (!SAFE.test(id)) throw new Error(`invalid id for storage path: ${id}`)
  return id
}

export function itemImagePath(ownerId: string, itemId: string, imageId: string): string {
  return `${assertId(ownerId)}/items/${assertId(itemId)}/${assertId(imageId)}.jpg`
}

export function snapshotPath(ownerId: string, snapshotId: string): string {
  return `${assertId(ownerId)}/snapshots/${assertId(snapshotId)}.jpg`
}
```

Create `apps/mobile/src/lib/colors.ts`:

```ts
export const COLORS = ['black', 'white', 'grey', 'beige', 'brown', 'red', 'pink', 'orange', 'yellow', 'green', 'blue', 'purple', 'multi'] as const
export type ColorSlug = (typeof COLORS)[number]

export const COLOR_LABELS: Record<ColorSlug, string> = {
  black: 'Black',
  white: 'White',
  grey: 'Grey',
  beige: 'Beige',
  brown: 'Brown',
  red: 'Red',
  pink: 'Pink',
  orange: 'Orange',
  yellow: 'Yellow',
  green: 'Green',
  blue: 'Blue',
  purple: 'Purple',
  multi: 'Multicolour',
}

export function colorLabel(slug: string | null): string | null {
  if (!slug) return null
  return (COLOR_LABELS as Record<string, string>)[slug] ?? slug
}
```

- [ ] **Step 4: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: closet-query (5), storage-paths (2), image-size (2) PASS; всего 41; typecheck чистый.

- [ ] **Step 5: Коммит**

```bash
git add apps/mobile
git commit -m "Приложение: поиск и фильтры Closet, пути Storage, размеры изображений, список цветов

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 4: Supabase‑репозитории, медиа‑адаптер Expo, DataGate в корневом layout

**Files:**
- Create: `apps/mobile/src/data/repos/mappers.ts`, `apps/mobile/src/data/repos/supabase.ts`, `apps/mobile/src/data/media.expo.ts`, `apps/mobile/src/data/DataGate.tsx`, `apps/mobile/src/test/renderApp.tsx`
- Modify: `apps/mobile/app/_layout.tsx`
- Test: `apps/mobile/__tests__/mappers-test.ts`

**Interfaces:**
- Consumes: `Repos` и репозитории из Task 1, `supabase` (`SupabaseClient<Database>`), `useAuth()`, `itemImagePath`/`snapshotPath`, `fitWithin`, `ToastProvider`.
- Produces: `rowToLocation`, `rowToItem`, `rowToSnapshot`, `rowToProfile` (чистые), `createSupabaseRepos(client, ownerId, media): Repos`, `createExpoMedia(): Media`, `DataGate({ children })` (строит репозитории из `session.user.id` один раз на сессию), `renderApp(routes, { initialUrl?, seed?, media? })` для тестов экранов.

- [ ] **Step 1: Падающий тест мапперов**

Create `apps/mobile/__tests__/mappers-test.ts`:

```ts
import { rowToItem, rowToLocation, rowToProfile, rowToSnapshot } from '@/data/repos/mappers'

test('rowToItem narrows enums, defaults arrays and sorts images by sort_order', () => {
  const item = rowToItem({
    id: 'i1',
    owner_id: 'u1',
    location_id: null,
    name: 'Coat',
    category: 'outerwear',
    subcategory: null,
    primary_color: 'black',
    colors: [],
    seasons: [],
    material: null,
    brand: null,
    availability: 'available',
    source: 'photo',
    source_snapshot_id: null,
    purchased_on: null,
    notes: null,
    tags: ['warm'],
    favorite: false,
    archived_at: null,
    created_at: '2026-11-10T10:00:00+00:00',
    updated_at: '2026-11-10T10:00:00+00:00',
    item_images: [
      { id: 'b', item_id: 'i1', owner_id: 'u1', storage_path: 'u1/items/i1/b.jpg', width: 1, height: 1, sort_order: 1, created_at: 'x' },
      { id: 'a', item_id: 'i1', owner_id: 'u1', storage_path: 'u1/items/i1/a.jpg', width: 1, height: 1, sort_order: 0, created_at: 'x' },
    ],
  })
  expect(item.category).toBe('outerwear')
  expect(item.tags).toEqual(['warm'])
  expect(item.images.map((i) => i.id)).toEqual(['a', 'b'])
  expect(item.createdAt).toBe('2026-11-10T10:00:00+00:00')
})

test('rowToItem throws on a category outside the domain list', () => {
  expect(() =>
    rowToItem({
      id: 'i1', owner_id: 'u1', location_id: null, name: '', category: 'hats', subcategory: null, primary_color: null, colors: [], seasons: [], material: null, brand: null,
      availability: 'available', source: 'photo', source_snapshot_id: null, purchased_on: null, notes: null, tags: [], favorite: false, archived_at: null,
      created_at: 'x', updated_at: 'x', item_images: [],
    }),
  ).toThrow(/category/)
})

test('rowToLocation, rowToSnapshot and rowToProfile map snake_case to camelCase', () => {
  expect(rowToLocation({ id: 'l1', owner_id: 'u1', name: 'Home', kind: 'wardrobe', sort_order: 2, created_at: 'c', updated_at: 'u' })).toEqual({ id: 'l1', name: 'Home', kind: 'wardrobe', sortOrder: 2, createdAt: 'c' })
  expect(rowToSnapshot({ id: 's1', owner_id: 'u1', location_id: 'l1', storage_path: 'u1/snapshots/s1.jpg', width: null, height: null, note: 'Top shelf', created_at: 'c' })).toEqual({ id: 's1', locationId: 'l1', storagePath: 'u1/snapshots/s1.jpg', width: null, height: null, note: 'Top shelf', createdAt: 'c' })
  expect(rowToProfile({ id: 'u1', display_name: null, onboarding_completed_at: null, current_location_id: 'l1', preferences: { a: 1 }, created_at: 'c', updated_at: 'u' })).toEqual({ id: 'u1', currentLocationId: 'l1', onboardingCompletedAt: null, preferences: { a: 1 } })
})
```

- [ ] **Step 2: Убедиться, что падает**

Run: `npm run mobile:test -- mappers`
Expected: FAIL, модуль не найден.

- [ ] **Step 3: Мапперы**

Create `apps/mobile/src/data/repos/mappers.ts`:

```ts
import { availabilitySchema, categorySchema, itemSourceSchema, locationKindSchema, type Tables } from '@meowdrobe/db'
import type { Item, ItemImage, Location, Profile, Snapshot } from '../types'

export type LocationRow = Tables<'locations'>
export type ItemImageRow = Tables<'item_images'>
export type ItemRow = Tables<'items'> & { item_images: ItemImageRow[] }
export type SnapshotRow = Tables<'snapshots'>
export type ProfileRow = Tables<'profiles'>

function parseEnum<T>(schema: { safeParse: (v: unknown) => { success: boolean; data?: T } }, value: unknown, field: string): T {
  const r = schema.safeParse(value)
  if (!r.success || r.data === undefined) throw new Error(`Unexpected ${field} value from the database: ${String(value)}`)
  return r.data
}

export function rowToLocation(row: LocationRow): Location {
  return { id: row.id, name: row.name, kind: parseEnum(locationKindSchema, row.kind, 'kind'), sortOrder: row.sort_order, createdAt: row.created_at }
}

export function rowToImage(row: ItemImageRow): ItemImage {
  return { id: row.id, itemId: row.item_id, storagePath: row.storage_path, width: row.width, height: row.height, sortOrder: row.sort_order }
}

export function rowToItem(row: ItemRow): Item {
  return {
    id: row.id,
    locationId: row.location_id,
    name: row.name,
    category: parseEnum(categorySchema, row.category, 'category'),
    subcategory: row.subcategory,
    primaryColor: row.primary_color,
    brand: row.brand,
    notes: row.notes,
    tags: row.tags ?? [],
    availability: parseEnum(availabilitySchema, row.availability, 'availability'),
    source: parseEnum(itemSourceSchema, row.source, 'source'),
    sourceSnapshotId: row.source_snapshot_id,
    favorite: row.favorite,
    archivedAt: row.archived_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    images: [...(row.item_images ?? [])].sort((a, b) => a.sort_order - b.sort_order).map(rowToImage),
  }
}

export function rowToSnapshot(row: SnapshotRow): Snapshot {
  return { id: row.id, locationId: row.location_id, storagePath: row.storage_path, width: row.width, height: row.height, note: row.note, createdAt: row.created_at }
}

export function rowToProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    currentLocationId: row.current_location_id,
    onboardingCompletedAt: row.onboarding_completed_at,
    preferences: (row.preferences && typeof row.preferences === 'object' && !Array.isArray(row.preferences) ? row.preferences : {}) as Record<string, unknown>,
  }
}
```

Если `Tables<'items'>` в сгенерированном файле типизирует `tags` как `string[]` без `null`, оператор `?? []` даст предупреждение линтера, но не ошибку компиляции: оставить.

- [ ] **Step 4: Supabase‑репозитории**

Create `apps/mobile/src/data/repos/supabase.ts`:

```ts
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@meowdrobe/db'
import * as Crypto from 'expo-crypto'
import type { Item, ItemPatch, NewItem, NewSnapshot } from '../types'
import { rowToItem, rowToLocation, rowToProfile, rowToSnapshot, rowToImage, type ItemRow } from './mappers'
import type { ItemsRepo, LocationsRepo, Media, ProfileRepo, Repos, SnapshotsRepo, StorageRepo } from './types'

const BUCKET = 'wardrobe'
const SIGNED_URL_TTL_SECONDS = 3600
const ITEM_SELECT = '*, item_images(*)'

/** Ошибка PostgREST/Storage как есть: у неё есть `code` и `message`, которые понимает describeError. */
function fail(error: { code?: string; message: string } | null): never {
  throw error ?? new Error('Unknown Supabase error')
}

export function createSupabaseRepos(client: SupabaseClient<Database>, ownerId: string, media: Media): Repos {
  const locations: LocationsRepo = {
    async list() {
      const { data, error } = await client.from('locations').select('*').order('name')
      if (error) fail(error)
      return data.map(rowToLocation)
    },
    async create({ name, kind }) {
      const { data, error } = await client.from('locations').insert({ name: name.trim(), kind }).select('*').single()
      if (error) fail(error)
      return rowToLocation(data)
    },
    async rename(id, name) {
      const { data, error } = await client.from('locations').update({ name: name.trim() }).eq('id', id).select('*').single()
      if (error) fail(error)
      return rowToLocation(data)
    },
    async remove(id, moveItemsTo) {
      // Две операции без транзакции: сначала переезд вещей, затем удаление места (снимки каскадом).
      // Если второй шаг упадёт, вещи уже переехали, а место осталось: пользователь повторит удаление.
      const moved = await client.from('items').update({ location_id: moveItemsTo }).eq('location_id', id)
      if (moved.error) fail(moved.error)
      const { error } = await client.from('locations').delete().eq('id', id)
      if (error) fail(error)
    },
  }

  const items: ItemsRepo = {
    async list() {
      const { data, error } = await client.from('items').select(ITEM_SELECT).is('archived_at', null).order('created_at', { ascending: false })
      if (error) fail(error)
      return (data as ItemRow[]).map(rowToItem)
    },
    async get(id) {
      const { data, error } = await client.from('items').select(ITEM_SELECT).eq('id', id).maybeSingle()
      if (error) fail(error)
      return data ? rowToItem(data as ItemRow) : null
    },
    async create(input: NewItem) {
      const { data, error } = await client
        .from('items')
        .insert({
          name: input.name,
          category: input.category,
          primary_color: input.primaryColor,
          location_id: input.locationId,
          brand: input.brand,
          notes: input.notes,
          source: input.source,
          source_snapshot_id: input.sourceSnapshotId,
        })
        .select(ITEM_SELECT)
        .single()
      if (error) fail(error)
      return rowToItem(data as ItemRow)
    },
    async update(id, patch: ItemPatch): Promise<Item> {
      const row: Database['public']['Tables']['items']['Update'] = {}
      if (patch.name !== undefined) row.name = patch.name
      if (patch.category !== undefined) row.category = patch.category
      if (patch.primaryColor !== undefined) row.primary_color = patch.primaryColor
      if (patch.locationId !== undefined) row.location_id = patch.locationId
      if (patch.brand !== undefined) row.brand = patch.brand
      if (patch.notes !== undefined) row.notes = patch.notes
      if (patch.availability !== undefined) row.availability = patch.availability
      if (patch.favorite !== undefined) row.favorite = patch.favorite
      const { data, error } = await client.from('items').update(row).eq('id', id).select(ITEM_SELECT).single()
      if (error) fail(error)
      return rowToItem(data as ItemRow)
    },
    async move(ids, locationId) {
      const { error } = await client.from('items').update({ location_id: locationId }).in('id', ids)
      if (error) fail(error)
    },
    async archive(id) {
      const { error } = await client.from('items').update({ archived_at: new Date().toISOString() }).eq('id', id)
      if (error) fail(error)
    },
    async restore(id) {
      const { error } = await client.from('items').update({ archived_at: null }).eq('id', id)
      if (error) fail(error)
    },
    async remove(id) {
      const { error } = await client.from('items').delete().eq('id', id)
      if (error) fail(error)
    },
    async addImage(itemId, image) {
      const { data, error } = await client
        .from('item_images')
        .insert({ id: image.id, item_id: itemId, storage_path: image.storagePath, width: image.width, height: image.height })
        .select('*')
        .single()
      if (error) fail(error)
      return rowToImage(data)
    },
  }

  const snapshots: SnapshotsRepo = {
    async list() {
      const { data, error } = await client.from('snapshots').select('*').order('created_at', { ascending: false })
      if (error) fail(error)
      return data.map(rowToSnapshot)
    },
    async get(id) {
      const { data, error } = await client.from('snapshots').select('*').eq('id', id).maybeSingle()
      if (error) fail(error)
      return data ? rowToSnapshot(data) : null
    },
    async create(input: NewSnapshot & { id: string }) {
      const { data, error } = await client
        .from('snapshots')
        .insert({ id: input.id, location_id: input.locationId, storage_path: input.storagePath, width: input.width, height: input.height, note: input.note })
        .select('*')
        .single()
      if (error) fail(error)
      return rowToSnapshot(data)
    },
    async remove(id) {
      const { error } = await client.from('snapshots').delete().eq('id', id)
      if (error) fail(error)
    },
  }

  const storage: StorageRepo = {
    async upload(path, image) {
      const { error } = await client.storage.from(BUCKET).upload(path, image.bytes, { contentType: image.contentType, upsert: false })
      if (error) fail(error)
    },
    async signedUrls(paths) {
      if (paths.length === 0) return {}
      const { data, error } = await client.storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_TTL_SECONDS)
      if (error) fail(error)
      const out: Record<string, string> = {}
      for (const entry of data) if (entry.signedUrl && entry.path && !entry.error) out[entry.path] = entry.signedUrl
      return out
    },
    async remove(paths) {
      if (paths.length === 0) return
      const { error } = await client.storage.from(BUCKET).remove(paths)
      if (error) fail(error)
    },
  }

  const profile: ProfileRepo = {
    async get() {
      const { data, error } = await client.from('profiles').select('*').eq('id', ownerId).single()
      if (error) fail(error)
      return rowToProfile(data)
    },
    async setCurrentLocation(locationId) {
      const { error } = await client.from('profiles').update({ current_location_id: locationId }).eq('id', ownerId)
      if (error) fail(error)
    },
  }

  return { ownerId, newId: () => Crypto.randomUUID(), locations, items, snapshots, storage, profile, media }
}
```

- [ ] **Step 5: Медиа‑адаптер Expo**

Create `apps/mobile/src/data/media.expo.ts`:

```ts
import { File } from 'expo-file-system'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as ImagePicker from 'expo-image-picker'
import { fitWithin } from '@/lib/image-size'
import type { PickResult, PickedImage, PreparedImage } from './types'
import type { Media } from './repos/types'

export const MAX_SIDE = 1600
export const JPEG_QUALITY = 0.8

function toPicked(assets: ImagePicker.ImagePickerAsset[]): PickedImage[] {
  return assets.map((a) => ({ uri: a.uri, width: a.width, height: a.height }))
}

export function createExpoMedia(): Media {
  return {
    async takePhoto(): Promise<PickResult> {
      const perm = await ImagePicker.requestCameraPermissionsAsync()
      if (!perm.granted) return { status: 'denied' }
      const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1, exif: false })
      if (res.canceled || res.assets.length === 0) return { status: 'cancelled' }
      return { status: 'ok', images: toPicked(res.assets) }
    },
    async pickImages(max): Promise<PickResult> {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync()
      if (!perm.granted) return { status: 'denied' }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: max > 1, selectionLimit: max, quality: 1, exif: false })
      if (res.canceled || res.assets.length === 0) return { status: 'cancelled' }
      return { status: 'ok', images: toPicked(res.assets.slice(0, max)) }
    },
    async prepare(image): Promise<PreparedImage> {
      const target = fitWithin(image.width, image.height, MAX_SIDE)
      const ctx = ImageManipulator.manipulate(image.uri)
      if (target.width !== image.width || target.height !== image.height) ctx.resize({ width: target.width, height: target.height })
      const rendered = await ctx.renderAsync()
      const saved = await rendered.saveAsync({ compress: JPEG_QUALITY, format: SaveFormat.JPEG })
      const bytes = await new File(saved.uri).bytes()
      return { bytes, width: saved.width, height: saved.height, contentType: 'image/jpeg' }
    },
  }
}
```

Если в установленной версии `expo-file-system` у `File` нет метода `bytes()`, использовать `await new File(saved.uri).arrayBuffer()` и обернуть в `new Uint8Array(...)`; если нового API нет вовсе, импортировать `expo-file-system/legacy` и читать `readAsStringAsync(uri, { encoding: 'base64' })` с декодированием через `aes-js`‑независимый `atob` в `Uint8Array`. Выбранный вариант указать в отчёте.

- [ ] **Step 6: DataGate и корневой layout**

Create `apps/mobile/src/data/DataGate.tsx`:

```tsx
import { useMemo, type PropsWithChildren } from 'react'
import { useAuth } from '@/features/auth/AuthProvider'
import { DataProvider } from './DataProvider'
import { createExpoMedia } from './media.expo'
import { createSupabaseRepos } from './repos/supabase'
import { supabase } from './supabase'

/** Строит репозитории для текущей сессии. Должен стоять внутри AuthGate: сессия там уже есть. */
export function DataGate({ children }: PropsWithChildren) {
  const { session } = useAuth()
  const ownerId = session?.user.id ?? null
  const repos = useMemo(() => (ownerId ? createSupabaseRepos(supabase, ownerId, createExpoMedia()) : null), [ownerId])
  if (!repos) return null
  return <DataProvider repos={repos}>{children}</DataProvider>
}
```

Modify `apps/mobile/app/_layout.tsx`: заменить содержимое на

```tsx
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { fontAssets } from '@/theme/fonts'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { AuthGate } from '@/features/auth/AuthGate'
import { DataGate } from '@/data/DataGate'
import { supabase } from '@/data/supabase'
import { queryClient } from '@/data/query-client'
import { ToastProvider } from '@/ui/Toast'

SplashScreen.preventAutoHideAsync().catch(() => {})

export default function RootLayout() {
  const [loaded, error] = useFonts(fontAssets)
  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync()
  }, [loaded, error])
  if (!loaded && !error) return null
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <ToastProvider>
              <AuthProvider client={supabase}>
                <AuthGate>
                  <DataGate>
                    <StatusBar style="dark" />
                    <Stack screenOptions={{ headerShown: false }}>
                      <Stack.Screen name="(tabs)" />
                      <Stack.Screen name="settings" options={{ presentation: 'formSheet', headerShown: true, title: 'Settings' }} />
                      <Stack.Screen name="intake/choose" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.5, 1], sheetGrabberVisible: true }} />
                      <Stack.Screen name="intake/review" options={{ presentation: 'formSheet', sheetAllowedDetents: [1], headerShown: true, title: 'Check the details' }} />
                      <Stack.Screen name="item/move" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.5, 1], sheetGrabberVisible: true }} />
                    </Stack>
                  </DataGate>
                </AuthGate>
              </AuthProvider>
            </ToastProvider>
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
```

Маршруты `intake/choose`, `intake/review`, `item/move` создаются в Task 8 и Task 7; до этого `Stack.Screen` на несуществующий файл даёт предупреждение expo-router в dev, но не ошибку. Если typed routes ругается на `name`, временно создать пустые файлы с `export default function Placeholder() { return null }` и заменить их в своих задачах.

- [ ] **Step 7: Хелпер renderApp для тестов экранов**

Create `apps/mobile/src/test/renderApp.tsx`:

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderRouter } from 'expo-router/testing-library'
import type { ComponentType, ReactNode } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { DataProvider } from '@/data/DataProvider'
import { createMemoryRepos, type MemoryMediaOptions, type MemorySeed } from '@/data/repos/memory'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { ToastProvider } from '@/ui/Toast'

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } }

export interface RenderAppOptions {
  initialUrl?: string
  seed?: MemorySeed
  media?: MemoryMediaOptions
  /** Дополнительные провайдеры поверх DataProvider (например IntakeProvider из Task 8). */
  extraProviders?: ComponentType<{ children: ReactNode }>[]
}

export async function renderApp(routes: Record<string, ComponentType<unknown>>, opts: RenderAppOptions = {}) {
  const repos = createMemoryRepos({ ownerId: 'me', seed: opts.seed, media: opts.media })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } })
  const extras = opts.extraProviders ?? []
  const wrapper = ({ children }: { children: ReactNode }) => {
    const inner = extras.reduceRight<ReactNode>((acc, Provider) => <Provider>{acc}</Provider>, children)
    return (
      <SafeAreaProvider initialMetrics={metrics}>
        <ThemeProvider>
          <QueryClientProvider client={client}>
            <ToastProvider>
              <DataProvider repos={repos}>{inner}</DataProvider>
            </ToastProvider>
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    )
  }
  const result = await renderRouter(routes, { initialUrl: opts.initialUrl ?? '/', wrapper })
  return { ...result, repos, client }
}
```

- [ ] **Step 8: Тесты и typecheck**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: mappers (3) PASS, всего 44; typecheck чистый. Если `renderRouter` возвращает не Promise, `await` безвреден.

- [ ] **Step 9: Коммит**

```bash
git add apps/mobile
git commit -m "Приложение: Supabase-репозитории, медиа-адаптер Expo, DataGate и хелпер renderApp для тестов

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 5: Места хранения: список, создание, переименование, удаление с переносом, текущее место

**Files:**
- Create: `apps/mobile/src/features/locations/useLocations.ts`, `apps/mobile/src/features/locations/LocationsScreen.tsx`, `apps/mobile/src/features/locations/LocationSwitcher.tsx`, `apps/mobile/app/(tabs)/closet/locations.tsx`
- Test: `apps/mobile/__tests__/locations-test.tsx`

**Interfaces:**
- Consumes: `useRepos()`, `qk`, `Chip`, `Field`, `Button`, `Card`, `ListState`, `confirm`, `useToast`, `describeError`, `locationNameSchema`, `LOCATION_KINDS`, `LOCATION_KIND_LABELS`.
- Produces: `useLocations(): UseQueryResult<Location[]>`, `useProfile(): UseQueryResult<Profile>`, `useCreateLocation()`, `useRenameLocation()`, `useRemoveLocation()`, `useSetCurrentLocation()` (все `useMutation` с инвалидацией `qk.locations`, `qk.items`, `qk.snapshots`, `qk.profile`), `LocationSwitcher({ value, onChange, includeAll?, includeUnplaced? })` с `value: 'all' | 'unplaced' | string`, `LocationsScreen`.

- [ ] **Step 1: Падающий тест**

Create `apps/mobile/__tests__/locations-test.tsx`:

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'
import Locations from '@app/(tabs)/closet/locations'
import { renderApp } from '@/test/renderApp'
import { makeItem, makeLocation, makeSnapshot } from '@/test/fixtures'

const routes = { '(tabs)/closet/locations': Locations }

afterEach(() => jest.restoreAllMocks())

test('empty state invites to add the first place, then creates it with a kind', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/closet/locations' })
  await waitFor(() => expect(screen.getByText('No places yet.')).toBeOnTheScreen())
  fireEvent.changeText(screen.getByLabelText('Name'), '  Berlin apartment ')
  fireEvent.press(screen.getByRole('button', { name: 'Suitcase' }))
  fireEvent.press(screen.getByRole('button', { name: 'Add place' }))
  await waitFor(() => expect(screen.getByText('Berlin apartment')).toBeOnTheScreen())
  expect(repos.state.locations[0]).toMatchObject({ name: 'Berlin apartment', kind: 'suitcase' })
  expect(screen.getByLabelText('Name').props.value).toBe('')
})

test('duplicate names show the friendly error and nothing is created', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/closet/locations', seed: { locations: [makeLocation({ name: 'Home' })] } })
  await waitFor(() => expect(screen.getByText('Home')).toBeOnTheScreen())
  fireEvent.changeText(screen.getByLabelText('Name'), 'home')
  fireEvent.press(screen.getByRole('button', { name: 'Add place' }))
  await waitFor(() => expect(screen.getByText('You already have a place with this name')).toBeOnTheScreen())
  expect(repos.state.locations).toHaveLength(1)
})

test('renaming a place updates the list', async () => {
  await renderApp(routes, { initialUrl: '/closet/locations', seed: { locations: [makeLocation({ id: 'home', name: 'Home' })] } })
  await waitFor(() => expect(screen.getByText('Home')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Rename Home' }))
  fireEvent.changeText(screen.getByLabelText('New name'), 'Flat')
  fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByText('Flat')).toBeOnTheScreen())
  expect(screen.queryByText('Home')).toBeNull()
})

test('deleting a place with items asks where to move them, moves them and drops snapshots', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const home = makeLocation({ id: 'home', name: 'Home' })
  const bag = makeLocation({ id: 'bag', name: 'Suitcase' })
  const { repos } = await renderApp(routes, {
    initialUrl: '/closet/locations',
    seed: { locations: [home, bag], items: [makeItem({ id: 'i1', locationId: 'home' }), makeItem({ id: 'i2', locationId: 'home' })], snapshots: [makeSnapshot({ id: 's1', locationId: 'home' })] },
  })
  await waitFor(() => expect(screen.getByText(/2 items/)).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Delete Home' }))
  expect(screen.getByText('Move 2 items to')).toBeOnTheScreen()
  fireEvent.press(screen.getByRole('button', { name: 'Suitcase' }))
  fireEvent.press(screen.getByRole('button', { name: 'Delete place' }))
  await waitFor(() => expect(screen.queryByText('Home')).toBeNull())
  expect(repos.state.items.every((i) => i.locationId === 'bag')).toBe(true)
  expect(repos.state.snapshots).toEqual([])
  expect(Alert.alert).toHaveBeenCalledTimes(1)
})

test('setting the current place is reflected with a label', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/closet/locations', seed: { locations: [makeLocation({ id: 'home', name: 'Home' })] } })
  await waitFor(() => expect(screen.getByText('Home')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Set Home as current' }))
  await waitFor(() => expect(screen.getByText('Current')).toBeOnTheScreen())
  expect(repos.state.profile.currentLocationId).toBe('home')
})
```

- [ ] **Step 2: Убедиться, что падает**

Run: `npm run mobile:test -- locations`
Expected: FAIL, `@app/(tabs)/closet/locations` не найден.

- [ ] **Step 3: Хуки**

Create `apps/mobile/src/features/locations/useLocations.ts`:

```ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { LocationKind } from '@meowdrobe/db'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'

export function useLocations() {
  const { locations } = useRepos()
  return useQuery({ queryKey: qk.locations, queryFn: () => locations.list() })
}

export function useProfile() {
  const { profile } = useRepos()
  return useQuery({ queryKey: qk.profile, queryFn: () => profile.get() })
}

function useInvalidateWardrobe() {
  const qc = useQueryClient()
  return async () => {
    await Promise.all([qc.invalidateQueries({ queryKey: qk.locations }), qc.invalidateQueries({ queryKey: qk.items }), qc.invalidateQueries({ queryKey: qk.snapshots }), qc.invalidateQueries({ queryKey: qk.profile })])
  }
}

export function useCreateLocation() {
  const { locations } = useRepos()
  const invalidate = useInvalidateWardrobe()
  return useMutation({ mutationFn: (input: { name: string; kind: LocationKind }) => locations.create(input), onSuccess: invalidate })
}

export function useRenameLocation() {
  const { locations } = useRepos()
  const invalidate = useInvalidateWardrobe()
  return useMutation({ mutationFn: (input: { id: string; name: string }) => locations.rename(input.id, input.name), onSuccess: invalidate })
}

export function useRemoveLocation() {
  const { locations } = useRepos()
  const invalidate = useInvalidateWardrobe()
  return useMutation({ mutationFn: (input: { id: string; moveItemsTo: string | null }) => locations.remove(input.id, input.moveItemsTo), onSuccess: invalidate })
}

export function useSetCurrentLocation() {
  const { profile } = useRepos()
  const invalidate = useInvalidateWardrobe()
  return useMutation({ mutationFn: (locationId: string | null) => profile.setCurrentLocation(locationId), onSuccess: invalidate })
}
```

- [ ] **Step 4: LocationSwitcher**

Create `apps/mobile/src/features/locations/LocationSwitcher.tsx`:

```tsx
import { ScrollView } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Chip } from '@/ui/Chip'
import { useLocations } from './useLocations'

export type LocationChoice = 'all' | 'unplaced' | string

export function LocationSwitcher({ value, onChange, includeAll = true, includeUnplaced = true }: { value: LocationChoice; onChange: (v: LocationChoice) => void; includeAll?: boolean; includeUnplaced?: boolean }) {
  const t = useTheme()
  const { data: locations = [] } = useLocations()
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(2), paddingVertical: t.spacing(1) }} accessibilityLabel="Places">
      {includeAll ? <Chip label="All places" selected={value === 'all'} onPress={() => onChange('all')} /> : null}
      {locations.map((l) => (
        <Chip key={l.id} label={l.name} selected={value === l.id} onPress={() => onChange(l.id)} />
      ))}
      {includeUnplaced ? <Chip label="No place" selected={value === 'unplaced'} onPress={() => onChange('unplaced')} /> : null}
    </ScrollView>
  )
}
```

- [ ] **Step 5: Экран мест**

Create `apps/mobile/src/features/locations/LocationsScreen.tsx`:

```tsx
import { LOCATION_KINDS, LOCATION_KIND_LABELS, locationNameSchema, type LocationKind } from '@meowdrobe/db'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { View } from 'react-native'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import type { Location } from '@/data/types'
import { countByLocation } from '@/lib/closet-query'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Chip } from '@/ui/Chip'
import { EmptyState } from '@/ui/EmptyState'
import { Field } from '@/ui/Field'
import { IconButton } from '@/ui/IconButton'
import { ListState, listStatus } from '@/ui/ListState'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { confirm } from '@/ui/confirm'
import { useCreateLocation, useLocations, useProfile, useRemoveLocation, useRenameLocation, useSetCurrentLocation } from './useLocations'

export function LocationsScreen() {
  const t = useTheme()
  const toast = useToast()
  const { items } = useRepos()
  const locationsQ = useLocations()
  const profileQ = useProfile()
  const itemsQ = useQuery({ queryKey: qk.items, queryFn: () => items.list() })
  const counts = countByLocation(itemsQ.data ?? [])
  const create = useCreateLocation()
  const setCurrent = useSetCurrentLocation()

  const [name, setName] = useState('')
  const [kind, setKind] = useState<LocationKind>('wardrobe')
  const [formError, setFormError] = useState<string | null>(null)

  const submit = () => {
    const parsed = locationNameSchema.safeParse(name)
    if (!parsed.success) {
      setFormError('Give the place a name (up to 60 characters)')
      return
    }
    setFormError(null)
    create.mutate(
      { name: parsed.data, kind },
      {
        onSuccess: () => {
          setName('')
          setKind('wardrobe')
          toast.show({ message: 'Place added' })
        },
        onError: (e) => setFormError(describeError(e)),
      },
    )
  }

  const list = locationsQ.data ?? []
  return (
    <Screen>
      <Text variant="label">Closet</Text>
      <Text variant="display" style={{ marginTop: t.spacing(1) }}>Places</Text>
      <Text variant="secondary" style={{ marginTop: t.spacing(2) }}>Wardrobes, suitcases, rooms. Each item lives in one place.</Text>

      <Card style={{ marginTop: t.spacing(6), gap: t.spacing(3) }}>
        <Field label="Name" value={name} onChangeText={setName} placeholder="Berlin apartment" error={formError} returnKeyType="done" onSubmitEditing={submit} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
          {LOCATION_KINDS.map((k) => (
            <Chip key={k} label={LOCATION_KIND_LABELS[k]} selected={kind === k} onPress={() => setKind(k)} />
          ))}
        </View>
        <Button label="Add place" onPress={submit} loading={create.isPending} />
      </Card>

      <View style={{ marginTop: t.spacing(6), gap: t.spacing(3) }}>
        <ListState
          status={listStatus(locationsQ, list.length)}
          error={locationsQ.error ? describeError(locationsQ.error) : null}
          onRetry={() => locationsQ.refetch()}
          empty={<EmptyState title="No places yet." description="Add the place where most of your clothes live. You can add a suitcase later." />}
        >
          {list.map((loc) => (
            <LocationRow
              key={loc.id}
              location={loc}
              count={counts.byLocation[loc.id] ?? 0}
              isCurrent={profileQ.data?.currentLocationId === loc.id}
              others={list.filter((l) => l.id !== loc.id)}
              onSetCurrent={() => setCurrent.mutate(loc.id, { onError: (e) => toast.show({ message: describeError(e) }) })}
            />
          ))}
        </ListState>
      </View>
    </Screen>
  )
}

function LocationRow({ location, count, isCurrent, others, onSetCurrent }: { location: Location; count: number; isCurrent: boolean; others: Location[]; onSetCurrent: () => void }) {
  const t = useTheme()
  const toast = useToast()
  const rename = useRenameLocation()
  const remove = useRemoveLocation()
  const [mode, setMode] = useState<'view' | 'rename' | 'delete'>('view')
  const [draft, setDraft] = useState(location.name)
  const [target, setTarget] = useState<string | null>(others[0]?.id ?? null)
  const [error, setError] = useState<string | null>(null)

  const saveName = () => {
    const parsed = locationNameSchema.safeParse(draft)
    if (!parsed.success) {
      setError('Give the place a name (up to 60 characters)')
      return
    }
    rename.mutate({ id: location.id, name: parsed.data }, { onSuccess: () => { setMode('view'); setError(null) }, onError: (e) => setError(describeError(e)) })
  }

  const startDelete = () => {
    if (count === 0) {
      void confirmAndDelete(null)
      return
    }
    setMode('delete')
  }

  const confirmAndDelete = async (moveTo: string | null) => {
    const ok = await confirm({ title: `Delete ${location.name}?`, message: count > 0 ? `${count} ${count === 1 ? 'item moves' : 'items move'} to ${moveTo ? others.find((o) => o.id === moveTo)?.name : 'no place'}. Snapshots of this place are deleted.` : 'This cannot be undone.', confirmLabel: 'Delete', destructive: true })
    if (!ok) return
    remove.mutate({ id: location.id, moveItemsTo: moveTo }, { onSuccess: () => toast.show({ message: 'Place deleted' }), onError: (e) => toast.show({ message: describeError(e) }) })
  }

  return (
    <Card style={{ gap: t.spacing(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing(2) }}>
        <View style={{ flex: 1 }}>
          <Text variant="title">{location.name}</Text>
          <Text variant="secondary">{`${LOCATION_KIND_LABELS[location.kind]} · ${count} ${count === 1 ? 'item' : 'items'}`}</Text>
        </View>
        {isCurrent ? <Chip label="Current" selected onPress={() => {}} /> : <IconButton name="location-outline" label={`Set ${location.name} as current`} onPress={onSetCurrent} />}
        <IconButton name="pencil-outline" label={`Rename ${location.name}`} onPress={() => setMode(mode === 'rename' ? 'view' : 'rename')} />
        <IconButton name="trash-outline" label={`Delete ${location.name}`} onPress={startDelete} />
      </View>
      {mode === 'rename' ? (
        <View style={{ gap: t.spacing(2) }}>
          <Field label="New name" value={draft} onChangeText={setDraft} error={error} autoFocus returnKeyType="done" onSubmitEditing={saveName} />
          <View style={{ flexDirection: 'row', gap: t.spacing(2) }}>
            <Button label="Save" onPress={saveName} loading={rename.isPending} style={{ flex: 1 }} />
            <Button label="Cancel" variant="ghost" onPress={() => { setMode('view'); setDraft(location.name); setError(null) }} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}
      {mode === 'delete' ? (
        <View style={{ gap: t.spacing(2) }}>
          <Text variant="body">{`Move ${count} ${count === 1 ? 'item' : 'items'} to`}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
            {others.map((o) => (
              <Chip key={o.id} label={o.name} selected={target === o.id} onPress={() => setTarget(o.id)} />
            ))}
            <Chip label="No place" selected={target === null} onPress={() => setTarget(null)} />
          </View>
          <View style={{ flexDirection: 'row', gap: t.spacing(2) }}>
            <Button label="Delete place" onPress={() => void confirmAndDelete(target)} loading={remove.isPending} style={{ flex: 1 }} />
            <Button label="Cancel" variant="ghost" onPress={() => setMode('view')} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}
    </Card>
  )
}
```

Create `apps/mobile/app/(tabs)/closet/locations.tsx`:

```tsx
import { LocationsScreen } from '@/features/locations/LocationsScreen'
export default LocationsScreen
```

- [ ] **Step 6: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: locations (5) PASS, всего 49; typecheck чистый; вывод без предупреждений `act(...)`. Если тест на удаление не находит «Suitcase» из‑за двух одинаковых подписей (строка места и чип), в тесте использовать `screen.getAllByRole('button', { name: 'Suitcase' }).at(-1)` и отметить это в отчёте.

- [ ] **Step 7: Коммит**

```bash
git add apps/mobile
git commit -m "Приложение: места хранения — список, создание, переименование, удаление с переносом вещей, текущее место

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 6: Сетка Closet с поиском и фильтрами, подписанные картинки, Home со сводкой

**Files:**
- Create: `apps/mobile/src/features/closet/useItems.ts`, `apps/mobile/src/features/closet/useSignedUrls.ts`, `apps/mobile/src/features/closet/StorageImage.tsx`, `apps/mobile/src/features/closet/ItemCard.tsx`
- Modify: `apps/mobile/src/features/closet/ClosetScreen.tsx` (переписать), `apps/mobile/src/features/home/HomeScreen.tsx` (переписать), `apps/mobile/__tests__/tabs-test.tsx` (обернуть в renderApp)
- Test: `apps/mobile/__tests__/closet-test.tsx`, `apps/mobile/__tests__/home-test.tsx`

**Interfaces:**
- Consumes: `filterItems`, `EMPTY_FILTER`, `countByLocation`, `LocationSwitcher`, `useLocations`, `useProfile`, `Chip`, `Field`, `ListState`, `EmptyState`, `CATEGORIES`, `CATEGORY_LABELS`.
- Produces: `useItems(): UseQueryResult<Item[]>`, `useItem(id)`, `useSignedUrls(paths: string[]): Record<string,string>` (staleTime 55 мин), `StorageImage({ path, style, alt })`, `ItemCard({ item, onPress })` с `accessibilityLabel` = название или метка категории, `ClosetScreen` принимает начальные параметры маршрута `q` и `category` (нужно кошке в Плане 3), `HomeScreen`.

- [ ] **Step 1: Падающие тесты**

Create `apps/mobile/__tests__/closet-test.tsx`:

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import Closet from '@app/(tabs)/closet/index'
import { renderApp } from '@/test/renderApp'
import { makeItem, makeLocation } from '@/test/fixtures'

const routes = { '(tabs)/closet/index': Closet }
const home = makeLocation({ id: 'home', name: 'Home' })
const bag = makeLocation({ id: 'bag', name: 'Suitcase' })
const seed = {
  locations: [home, bag],
  items: [
    makeItem({ id: 'coat', name: 'Black coat', category: 'outerwear', locationId: 'home', images: [{ id: 'img1', itemId: 'coat', storagePath: 'me/items/coat/img1.jpg', width: 1, height: 1, sortOrder: 0 }] }),
    makeItem({ id: 'tee', name: '', category: 'tops', locationId: 'home' }),
    makeItem({ id: 'boots', name: 'Chelsea boots', category: 'shoes', locationId: 'bag' }),
  ],
}

test('empty closet shows the brief copy and an Add clothes action', async () => {
  await renderApp(routes, { initialUrl: '/closet' })
  await waitFor(() => expect(screen.getByText('Nothing here yet.')).toBeOnTheScreen())
  expect(screen.getByText('Add your first item to see it here.')).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Add clothes' })).toBeOnTheScreen()
})

test('shows items with name or category label, filters by place, category and search', async () => {
  await renderApp(routes, { initialUrl: '/closet', seed })
  await waitFor(() => expect(screen.getByLabelText('Black coat')).toBeOnTheScreen())
  expect(screen.getByLabelText('Tops')).toBeOnTheScreen()
  expect(screen.getByText('3 items')).toBeOnTheScreen()

  fireEvent.press(screen.getByRole('button', { name: 'Suitcase' }))
  await waitFor(() => expect(screen.queryByLabelText('Black coat')).toBeNull())
  expect(screen.getByLabelText('Chelsea boots')).toBeOnTheScreen()

  fireEvent.press(screen.getByRole('button', { name: 'All places' }))
  fireEvent.press(screen.getByRole('button', { name: 'Outerwear' }))
  await waitFor(() => expect(screen.getByText('1 item')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Outerwear' }))

  fireEvent.changeText(screen.getByLabelText('Search'), 'boots')
  await waitFor(() => expect(screen.getByText('1 item')).toBeOnTheScreen())
  expect(screen.getByLabelText('Chelsea boots')).toBeOnTheScreen()

  fireEvent.changeText(screen.getByLabelText('Search'), 'zzz')
  await waitFor(() => expect(screen.getByText('Nothing matches your search.')).toBeOnTheScreen())
})

test('item with an uploaded photo renders a signed image, item without one shows the category placeholder', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/closet', seed })
  await repos.storage.upload('me/items/coat/img1.jpg', { bytes: new Uint8Array([1]), width: 1, height: 1, contentType: 'image/jpeg' })
  await waitFor(() => expect(screen.getByTestId('image-me/items/coat/img1.jpg')).toBeOnTheScreen())
  expect(screen.getByTestId('image-me/items/coat/img1.jpg').props.source).toMatchObject({ uri: 'memory://me/items/coat/img1.jpg?token=signed' })
  expect(screen.getByTestId('placeholder-tee')).toBeOnTheScreen()
})

test('shows an error with Retry when loading fails', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/closet', seed })
  await waitFor(() => expect(screen.getByLabelText('Black coat')).toBeOnTheScreen())
  const original = repos.items.list
  repos.items.list = () => Promise.reject(new Error('Network request failed'))
  fireEvent.press(screen.getByRole('button', { name: 'Refresh' }))
  await waitFor(() => expect(screen.getByText("You're offline. Try again when you're back online")).toBeOnTheScreen())
  repos.items.list = original
  fireEvent.press(screen.getByRole('button', { name: 'Retry' }))
  await waitFor(() => expect(screen.getByLabelText('Black coat')).toBeOnTheScreen())
})
```

Create `apps/mobile/__tests__/home-test.tsx`:

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Text } from 'react-native'
import Home from '@app/(tabs)/index'
import { renderApp } from '@/test/renderApp'
import { makeItem, makeLocation } from '@/test/fixtures'

const Choose = () => <Text>intake choose</Text>
const routes = { '(tabs)/index': Home, 'intake/choose': Choose }

test('empty home keeps the brief copy and Add clothes opens the intake sheet', async () => {
  await renderApp(routes, { initialUrl: '/' })
  await waitFor(() => expect(screen.getByText('Your wardrobe is empty.')).toBeOnTheScreen())
  expect(screen.getByText('Add a few items to get started.')).toBeOnTheScreen()
  fireEvent.press(screen.getByRole('button', { name: 'Add clothes' }))
  await waitFor(() => expect(screen.getByText('intake choose')).toBeOnTheScreen())
})

test('home summarises items per place and switches the current place', async () => {
  const { repos } = await renderApp(routes, {
    initialUrl: '/',
    seed: {
      locations: [makeLocation({ id: 'home', name: 'Home' }), makeLocation({ id: 'bag', name: 'Suitcase' })],
      items: [makeItem({ id: 'a', name: 'Coat', locationId: 'home' }), makeItem({ id: 'b', name: 'Boots', locationId: 'bag' }), makeItem({ id: 'c', locationId: null })],
      profile: { currentLocationId: 'home' },
    },
  })
  await waitFor(() => expect(screen.getByText('3 items in 2 places')).toBeOnTheScreen())
  expect(screen.getByText('1 item here')).toBeOnTheScreen()
  expect(screen.getByText('Recent')).toBeOnTheScreen()
  fireEvent.press(screen.getByRole('button', { name: 'Suitcase' }))
  await waitFor(() => expect(repos.state.profile.currentLocationId).toBe('bag'))
})
```

- [ ] **Step 2: Убедиться, что падают**

Run: `npm run mobile:test -- closet home`
Expected: FAIL: нет текстов «Nothing here yet.» с новым описанием, нет `useItems`, Home не содержит сводки.

- [ ] **Step 3: Хуки данных и картинки**

Create `apps/mobile/src/features/closet/useItems.ts`:

```ts
import { useQuery } from '@tanstack/react-query'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'

export function useItems() {
  const { items } = useRepos()
  return useQuery({ queryKey: qk.items, queryFn: () => items.list() })
}

export function useItem(id: string) {
  const { items } = useRepos()
  return useQuery({ queryKey: qk.item(id), queryFn: () => items.get(id) })
}
```

Create `apps/mobile/src/features/closet/useSignedUrls.ts`:

```ts
import { useQuery } from '@tanstack/react-query'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'

const FIFTY_FIVE_MINUTES = 55 * 60 * 1000

/** Подписанные URL для набора путей. Ключ запроса включает пути, поэтому один и тот же набор берётся из кэша. */
export function useSignedUrls(paths: string[]): Record<string, string> {
  const { storage } = useRepos()
  const sorted = [...paths].sort()
  const q = useQuery({
    queryKey: qk.signedUrls(sorted),
    queryFn: () => storage.signedUrls(sorted),
    enabled: sorted.length > 0,
    staleTime: FIFTY_FIVE_MINUTES,
    gcTime: FIFTY_FIVE_MINUTES,
  })
  return q.data ?? {}
}
```

Create `apps/mobile/src/features/closet/StorageImage.tsx`:

```tsx
import { Image } from 'expo-image'
import type { StyleProp, ViewStyle } from 'react-native'
import { View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { useSignedUrls } from './useSignedUrls'

/** Картинка из приватного bucket по пути. Пока URL нет (или его не удалось получить), рисует мягкую заглушку. */
export function StorageImage({ path, style, alt }: { path: string; style?: StyleProp<ViewStyle>; alt: string }) {
  const t = useTheme()
  const urls = useSignedUrls([path])
  const uri = urls[path]
  if (!uri) return <View accessibilityLabel={alt} style={[{ backgroundColor: t.colors.primarySoft }, style]} />
  return <Image testID={`image-${path}`} accessibilityLabel={alt} source={{ uri }} contentFit="cover" transition={150} cachePolicy="memory-disk" style={style} />
}
```

Create `apps/mobile/src/features/closet/ItemCard.tsx`:

```tsx
import { CATEGORY_LABELS } from '@meowdrobe/db'
import { Pressable, View } from 'react-native'
import type { Item } from '@/data/types'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from '@/ui/Text'
import { StorageImage } from './StorageImage'

export function itemTitle(item: Item): string {
  return item.name.trim() || CATEGORY_LABELS[item.category]
}

export function ItemCard({ item, onPress }: { item: Item; onPress: () => void }) {
  const t = useTheme()
  const title = itemTitle(item)
  const cover = item.images[0]
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.85 : 1 })}>
      <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.card, borderWidth: 1, borderColor: t.colors.border, overflow: 'hidden' }}>
        {cover ? (
          <StorageImage path={cover.storagePath} alt={title} style={{ aspectRatio: 3 / 4, width: '100%' }} />
        ) : (
          <View testID={`placeholder-${item.id}`} style={{ aspectRatio: 3 / 4, width: '100%', backgroundColor: t.colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="label">{CATEGORY_LABELS[item.category]}</Text>
          </View>
        )}
        <View style={{ padding: t.spacing(2), gap: 2 }}>
          <Text variant="body" numberOfLines={1}>{title}</Text>
          <Text variant="label">{CATEGORY_LABELS[item.category]}</Text>
        </View>
      </View>
    </Pressable>
  )
}
```

- [ ] **Step 4: ClosetScreen**

Replace `apps/mobile/src/features/closet/ClosetScreen.tsx`:

```tsx
import { CATEGORIES, CATEGORY_LABELS, type Category } from '@meowdrobe/db'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { FlatList, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { EMPTY_FILTER, filterItems, type ClosetFilter } from '@/lib/closet-query'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { EmptyState } from '@/ui/EmptyState'
import { Field } from '@/ui/Field'
import { IconButton } from '@/ui/IconButton'
import { ListState, listStatus } from '@/ui/ListState'
import { Text } from '@/ui/Text'
import { LocationSwitcher } from '@/features/locations/LocationSwitcher'
import { SnapshotShelf } from '@/features/snapshots/SnapshotShelf'
import { ItemCard } from './ItemCard'
import { useItems } from './useItems'

function isCategory(v: unknown): v is Category {
  return typeof v === 'string' && (CATEGORIES as readonly string[]).includes(v)
}

export function ClosetScreen() {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const params = useLocalSearchParams<{ q?: string; category?: string; location?: string }>()
  const itemsQ = useItems()
  const [filter, setFilter] = useState<ClosetFilter>({
    ...EMPTY_FILTER,
    query: params.q ?? '',
    category: isCategory(params.category) ? params.category : 'all',
    locationId: params.location ?? 'all',
  })

  const all = itemsQ.data ?? []
  const visible = useMemo(() => filterItems(all, filter), [all, filter])
  const hasFilter = filter.query.trim() !== '' || filter.category !== 'all' || filter.locationId !== 'all'
  const status = listStatus(itemsQ, all.length)

  const header = (
    <View style={{ gap: t.spacing(3), paddingBottom: t.spacing(3) }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Text variant="label">Closet</Text>
          <Text variant="display" style={{ marginTop: t.spacing(1) }}>All your clothes</Text>
        </View>
        <View style={{ flexDirection: 'row' }}>
          <IconButton name="refresh-outline" label="Refresh" onPress={() => itemsQ.refetch()} />
          <IconButton name="file-tray-stacked-outline" label="Places" onPress={() => router.push('/closet/locations')} />
        </View>
      </View>
      <Field label="Search" value={filter.query} onChangeText={(query) => setFilter((f) => ({ ...f, query }))} placeholder="Name, brand, tag" autoCapitalize="none" />
      <LocationSwitcher value={filter.locationId} onChange={(locationId) => setFilter((f) => ({ ...f, locationId }))} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(2) }} accessibilityLabel="Categories">
        {CATEGORIES.map((c) => (
          <Chip key={c} label={CATEGORY_LABELS[c]} selected={filter.category === c} onPress={() => setFilter((f) => ({ ...f, category: f.category === c ? 'all' : c }))} />
        ))}
      </ScrollView>
      {filter.locationId !== 'all' && filter.locationId !== 'unplaced' ? <SnapshotShelf locationId={filter.locationId} /> : null}
      {status === 'ready' ? <Text variant="secondary">{`${visible.length} ${visible.length === 1 ? 'item' : 'items'}`}</Text> : null}
    </View>
  )

  return (
    <View style={{ flex: 1, backgroundColor: t.colors.background, paddingTop: insets.top + t.spacing(2) }}>
      <FlatList
        data={status === 'ready' ? visible : []}
        keyExtractor={(i) => i.id}
        numColumns={2}
        columnWrapperStyle={{ gap: t.spacing(3) }}
        contentContainerStyle={{ paddingHorizontal: t.spacing(4), paddingBottom: t.spacing(24), gap: t.spacing(3) }}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => <ItemCard item={item} onPress={() => router.push({ pathname: '/closet/item/[id]', params: { id: item.id } })} />}
        ListEmptyComponent={
          <ListState
            status={status}
            error={itemsQ.error ? describeError(itemsQ.error) : null}
            onRetry={() => itemsQ.refetch()}
            empty={
              <EmptyState title="Nothing here yet." description="Add your first item to see it here." action={{ label: 'Add clothes', onPress: () => router.push('/intake/choose') }} />
            }
          >
            {hasFilter && visible.length === 0 ? (
              <EmptyState title="Nothing matches your search." description="Try another word or clear the filters." action={{ label: 'Clear filters', onPress: () => setFilter(EMPTY_FILTER) }} />
            ) : null}
          </ListState>
        }
      />
      {status === 'ready' ? (
        <View style={{ position: 'absolute', left: t.spacing(4), right: t.spacing(4), bottom: insets.bottom + t.spacing(2) }}>
          <Button label="Add clothes" onPress={() => router.push('/intake/choose')} />
        </View>
      ) : null}
    </View>
  )
}
```

Решение: Closet всегда открывается на «All places»; фильтр по текущему месту пользователь ставит сам (параметры `q`, `category`, `location` нужны кошке из Плана 3).

`SnapshotShelf` появляется в Task 9. До него создать заглушку `apps/mobile/src/features/snapshots/SnapshotShelf.tsx`:

```tsx
export function SnapshotShelf(_props: { locationId: string }) {
  return null
}
```

- [ ] **Step 5: HomeScreen**

Replace `apps/mobile/src/features/home/HomeScreen.tsx`:

```tsx
import { useRouter } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { countByLocation, sortItems } from '@/lib/closet-query'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Chip } from '@/ui/Chip'
import { EmptyState } from '@/ui/EmptyState'
import { IconButton } from '@/ui/IconButton'
import { ListState, listStatus } from '@/ui/ListState'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { ItemCard } from '@/features/closet/ItemCard'
import { useItems } from '@/features/closet/useItems'
import { useLocations, useProfile, useSetCurrentLocation } from '@/features/locations/useLocations'

export function HomeScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const itemsQ = useItems()
  const locationsQ = useLocations()
  const profileQ = useProfile()
  const setCurrent = useSetCurrentLocation()

  const items = itemsQ.data ?? []
  const locations = locationsQ.data ?? []
  const counts = countByLocation(items)
  const currentId = profileQ.data?.currentLocationId ?? null
  const here = currentId ? counts.byLocation[currentId] ?? 0 : null
  const recent = sortItems(items).slice(0, 4)
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Text variant="label">Home</Text>
          <Text variant="display" style={{ marginTop: t.spacing(1) }}>Your wardrobe</Text>
        </View>
        <IconButton name="settings-outline" label="Settings" onPress={() => router.push('/settings')} />
      </View>

      {locations.length > 0 ? (
        <View style={{ marginTop: t.spacing(4), gap: t.spacing(2) }}>
          <Text variant="label">Current place</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(2) }}>
            {locations.map((l) => (
              <Chip key={l.id} label={l.name} selected={currentId === l.id} onPress={() => setCurrent.mutate(l.id, { onError: (e) => toast.show({ message: describeError(e) }) })} />
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={{ marginTop: t.spacing(6) }}>
        <ListState
          status={listStatus(itemsQ, items.length)}
          error={itemsQ.error ? describeError(itemsQ.error) : null}
          onRetry={() => itemsQ.refetch()}
          empty={<EmptyState title="Your wardrobe is empty." description="Add a few items to get started." action={{ label: 'Add clothes', onPress: () => router.push('/intake/choose') }} />}
        >
          <Card style={{ gap: t.spacing(1) }}>
            <Text variant="title">{`${plural(counts.total, 'item', 'items')} in ${plural(locations.length, 'place', 'places')}`}</Text>
            {here !== null ? <Text variant="secondary">{`${plural(here, 'item', 'items')} here`}</Text> : null}
            {counts.unplaced > 0 ? <Text variant="secondary">{`${plural(counts.unplaced, 'item', 'items')} without a place`}</Text> : null}
          </Card>
          <Button label="Add clothes" onPress={() => router.push('/intake/choose')} style={{ marginTop: t.spacing(3) }} />
          <Text variant="title" style={{ marginTop: t.spacing(6) }}>Recent</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(3), marginTop: t.spacing(3) }}>
            {recent.map((item) => (
              <View key={item.id} style={{ width: '47%' }}>
                <ItemCard item={item} onPress={() => router.push({ pathname: '/closet/item/[id]', params: { id: item.id } })} />
              </View>
            ))}
          </View>
        </ListState>
      </View>
    </Screen>
  )
}
```

- [ ] **Step 6: Обновить tabs-test**

Replace `apps/mobile/__tests__/tabs-test.tsx`:

```tsx
import { screen, waitFor } from '@testing-library/react-native'
import TabsLayout from '@app/(tabs)/_layout'
import Home from '@app/(tabs)/index'
import Closet from '@app/(tabs)/closet/index'
import Plan from '@app/(tabs)/plan/index'
import Style from '@app/(tabs)/style/index'
import Friends from '@app/(tabs)/friends/index'
import { renderApp } from '@/test/renderApp'

const routes = {
  '(tabs)/_layout': TabsLayout,
  '(tabs)/index': Home,
  '(tabs)/closet/index': Closet,
  '(tabs)/plan/index': Plan,
  '(tabs)/style/index': Style,
  '(tabs)/friends/index': Friends,
}

test('shows the five tabs with visible labels', async () => {
  await renderApp(routes, { initialUrl: '/' })
  for (const label of ['Home', 'Closet', 'Plan', 'Style', 'Friends']) {
    expect(screen.getByLabelText(label)).toBeOnTheScreen()
  }
})

test('home shows the empty wardrobe copy from the brief', async () => {
  await renderApp(routes, { initialUrl: '/' })
  await waitFor(() => expect(screen.getByText('Your wardrobe is empty.')).toBeOnTheScreen())
  expect(screen.getByText('Add a few items to get started.')).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Add clothes' })).toBeOnTheScreen()
})

test('placeholder tabs do not pretend to have data', async () => {
  await renderApp(routes, { initialUrl: '/style' })
  expect(screen.getByText(/isn't ready yet/)).toBeOnTheScreen()
  expect(screen.queryByText('Add clothes')).toBeNull()
  expect(screen.queryByText(/outfit for today/i)).toBeNull()
})
```

- [ ] **Step 7: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: closet (4), home (2), tabs (3) PASS, всего 55; typecheck чистый. Если typed routes не знает `/closet/item/[id]` до создания файла в Task 7, временно создать `apps/mobile/app/(tabs)/closet/item/[id]/index.tsx` с `export default function Placeholder() { return null }` и отметить в отчёте.

- [ ] **Step 8: Коммит**

```bash
git add apps/mobile
git commit -m "Приложение: сетка Closet с поиском, фильтрами и подписанными картинками, Home со сводкой и текущим местом

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 7: Карточка вещи, редактирование, перенос, удаление с Undo

**Files:**
- Create: `apps/mobile/src/features/closet/ItemForm.tsx`, `apps/mobile/src/features/closet/ItemDetailScreen.tsx`, `apps/mobile/src/features/closet/ItemEditScreen.tsx`, `apps/mobile/src/features/closet/MoveScreen.tsx`, `apps/mobile/src/features/closet/useItemActions.ts`, `apps/mobile/app/(tabs)/closet/item/[id]/index.tsx`, `apps/mobile/app/(tabs)/closet/item/[id]/edit.tsx`, `apps/mobile/app/item/move.tsx`
- Test: `apps/mobile/__tests__/item-detail-test.tsx`

**Interfaces:**
- Consumes: `useItem`, `useItems`, `StorageImage`, `itemTitle`, `useLocations`, `useProfile`, `Chip`, `Field`, `confirm`, `useToast`, `COLORS`, `COLOR_LABELS`, `colorLabel`, `AVAILABILITY`, `AVAILABILITY_LABELS`.
- Produces: `ItemForm({ value, onChange, locations })` с `ItemFormValue = { name; category: Category | null; primaryColor: string | null; locationId: string | null; brand: string; notes: string }` и `validateItemForm(v): { ok: true; data } | { ok: false; error }`; `useUpdateItem()`, `useMoveItems()`, `useDeleteItem()` (archive → toast Undo 5 с → remove + storage.remove), `ItemDetailScreen`, `ItemEditScreen`, `MoveScreen` (параметр `ids` через запятую).

- [ ] **Step 1: Падающий тест**

Create `apps/mobile/__tests__/item-detail-test.tsx`:

```tsx
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'
import Closet from '@app/(tabs)/closet/index'
import ItemDetail from '@app/(tabs)/closet/item/[id]/index'
import ItemEdit from '@app/(tabs)/closet/item/[id]/edit'
import Move from '@app/item/move'
import { renderApp } from '@/test/renderApp'
import { makeItem, makeLocation } from '@/test/fixtures'

const routes = { '(tabs)/closet/index': Closet, '(tabs)/closet/item/[id]/index': ItemDetail, '(tabs)/closet/item/[id]/edit': ItemEdit, 'item/move': Move }
const seed = {
  locations: [makeLocation({ id: 'home', name: 'Home' }), makeLocation({ id: 'bag', name: 'Suitcase' })],
  items: [makeItem({ id: 'coat', name: 'Black coat', category: 'outerwear', locationId: 'home', primaryColor: 'black', images: [{ id: 'img1', itemId: 'coat', storagePath: 'me/items/coat/img1.jpg', width: 1, height: 1, sortOrder: 0 }] })],
}

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

test('detail shows title, place, colour and status; edit saves changes', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/closet/item/coat', seed })
  await waitFor(() => expect(screen.getByText('Black coat')).toBeOnTheScreen())
  expect(screen.getByText('Home')).toBeOnTheScreen()
  expect(screen.getByText('Black')).toBeOnTheScreen()
  expect(screen.getByText('Available')).toBeOnTheScreen()

  fireEvent.press(screen.getByRole('button', { name: 'Edit' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  fireEvent.changeText(screen.getByLabelText('Name'), 'Wool coat')
  fireEvent.press(screen.getByRole('button', { name: 'Packed' }))
  fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByText('Wool coat')).toBeOnTheScreen())
  expect(screen.getByText('Packed')).toBeOnTheScreen()
  expect(repos.state.items[0]).toMatchObject({ name: 'Wool coat', availability: 'packed' })
})

test('edit refuses to save without a category', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/closet/item/coat/edit', seed })
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Outerwear' }))
  fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByText('Pick a category')).toBeOnTheScreen())
  expect(repos.state.items[0].category).toBe('outerwear')
})

test('move sheet changes the place of the item', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/item/move?ids=coat', seed })
  await waitFor(() => expect(screen.getByText('Move to')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Suitcase' }))
  await waitFor(() => expect(repos.state.items[0].locationId).toBe('bag'))
})

test('delete asks for confirmation, offers Undo for 5 seconds, then removes row and files', async () => {
  jest.useFakeTimers()
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const { repos } = await renderApp(routes, { initialUrl: '/closet/item/coat', seed })
  await repos.storage.upload('me/items/coat/img1.jpg', { bytes: new Uint8Array([1]), width: 1, height: 1, contentType: 'image/jpeg' })
  await waitFor(() => expect(screen.getByText('Black coat')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(screen.getByText('Item deleted')).toBeOnTheScreen())
  expect(repos.state.items[0].archivedAt).not.toBeNull()
  await act(async () => {
    jest.advanceTimersByTime(5000)
  })
  await waitFor(() => expect(repos.state.items).toHaveLength(0))
  expect(repos.state.objects.has('me/items/coat/img1.jpg')).toBe(false)
})

test('Undo restores the item and nothing is removed', async () => {
  jest.useFakeTimers()
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const { repos } = await renderApp(routes, { initialUrl: '/closet/item/coat', seed })
  await waitFor(() => expect(screen.getByText('Black coat')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Undo' })).toBeOnTheScreen())
  await act(async () => {
    jest.advanceTimersByTime(4000)
  })
  fireEvent.press(screen.getByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(repos.state.items[0].archivedAt).toBeNull())
  await act(async () => {
    jest.advanceTimersByTime(6000)
  })
  expect(repos.state.items).toHaveLength(1)
})
```

- [ ] **Step 2: Убедиться, что падает**

Run: `npm run mobile:test -- item-detail`
Expected: FAIL, маршруты не найдены.

- [ ] **Step 3: Форма вещи**

Create `apps/mobile/src/features/closet/ItemForm.tsx`:

```tsx
import { CATEGORIES, CATEGORY_LABELS, type Category } from '@meowdrobe/db'
import { ScrollView, View } from 'react-native'
import type { Location } from '@/data/types'
import { COLORS, COLOR_LABELS } from '@/lib/colors'
import { useTheme } from '@/theme/ThemeProvider'
import { Chip } from '@/ui/Chip'
import { Field } from '@/ui/Field'
import { Text } from '@/ui/Text'

export interface ItemFormValue {
  name: string
  category: Category | null
  primaryColor: string | null
  locationId: string | null
  brand: string
  notes: string
}

export const emptyItemForm = (locationId: string | null = null): ItemFormValue => ({ name: '', category: null, primaryColor: null, locationId, brand: '', notes: '' })

export type ValidItemForm = Omit<ItemFormValue, 'category' | 'brand' | 'notes'> & { category: Category; brand: string | null; notes: string | null }

export function validateItemForm(v: ItemFormValue): { ok: true; data: ValidItemForm } | { ok: false; error: string } {
  if (!v.category) return { ok: false, error: 'Pick a category' }
  if (v.name.trim().length > 80) return { ok: false, error: 'Keep the name under 80 characters' }
  return { ok: true, data: { name: v.name.trim(), category: v.category, primaryColor: v.primaryColor, locationId: v.locationId, brand: v.brand.trim() || null, notes: v.notes.trim() || null } }
}

export function ItemForm({ value, onChange, locations, error }: { value: ItemFormValue; onChange: (v: ItemFormValue) => void; locations: Location[]; error?: string | null }) {
  const t = useTheme()
  const set = <K extends keyof ItemFormValue>(k: K, val: ItemFormValue[K]) => onChange({ ...value, [k]: val })
  return (
    <View style={{ gap: t.spacing(4) }}>
      <Field label="Name" value={value.name} onChangeText={(name) => set('name', name)} placeholder="Optional, e.g. Black wool coat" />
      <View style={{ gap: t.spacing(2) }}>
        <Text variant="label">Category</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
          {CATEGORIES.map((c) => (
            <Chip key={c} label={CATEGORY_LABELS[c]} selected={value.category === c} onPress={() => set('category', value.category === c ? null : c)} />
          ))}
        </View>
        {error ? <Text variant="secondary" style={{ color: t.colors.danger }}>{error}</Text> : null}
      </View>
      <View style={{ gap: t.spacing(2) }}>
        <Text variant="label">Colour</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(2) }}>
          {COLORS.map((c) => (
            <Chip key={c} label={COLOR_LABELS[c]} selected={value.primaryColor === c} onPress={() => set('primaryColor', value.primaryColor === c ? null : c)} />
          ))}
        </ScrollView>
      </View>
      <View style={{ gap: t.spacing(2) }}>
        <Text variant="label">Where is this item?</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
          {locations.map((l) => (
            <Chip key={l.id} label={l.name} selected={value.locationId === l.id} onPress={() => set('locationId', l.id)} />
          ))}
          <Chip label="No place" selected={value.locationId === null} onPress={() => set('locationId', null)} />
        </View>
      </View>
      <Field label="Brand" value={value.brand} onChangeText={(brand) => set('brand', brand)} placeholder="Optional" />
      <Field label="Notes" value={value.notes} onChangeText={(notes) => set('notes', notes)} placeholder="Optional" multiline />
    </View>
  )
}
```

- [ ] **Step 4: Действия над вещью**

Create `apps/mobile/src/features/closet/useItemActions.ts`:

```ts
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import type { Item, ItemPatch } from '@/data/types'
import { describeError } from '@/lib/errors'
import { useToast } from '@/ui/Toast'

export const UNDO_MS = 5000

function useInvalidateItems() {
  const qc = useQueryClient()
  return async (id?: string) => {
    await qc.invalidateQueries({ queryKey: qk.items })
    if (id) await qc.invalidateQueries({ queryKey: qk.item(id) })
  }
}

export function useUpdateItem() {
  const { items } = useRepos()
  const invalidate = useInvalidateItems()
  return useMutation({ mutationFn: (input: { id: string; patch: ItemPatch }) => items.update(input.id, input.patch), onSuccess: (_d, v) => invalidate(v.id) })
}

export function useMoveItems() {
  const { items } = useRepos()
  const invalidate = useInvalidateItems()
  return useMutation({ mutationFn: (input: { ids: string[]; locationId: string | null }) => items.move(input.ids, input.locationId), onSuccess: () => invalidate() })
}

/**
 * Мягкое удаление с Undo: archive → тост на 5 секунд → remove строки и файлов.
 * Undo вызывает restore. Если remove упал, вещь остаётся архивной: при следующем запуске её не видно,
 * а файлы подчистит ручной запрос из Плана 3; пользователь видит тост с ошибкой.
 */
export function useDeleteItem() {
  const { items, storage } = useRepos()
  const invalidate = useInvalidateItems()
  const toast = useToast()
  return useCallback(
    async (item: Item, opts: { onArchived?: () => void } = {}) => {
      try {
        await items.archive(item.id)
      } catch (e) {
        toast.show({ message: describeError(e) })
        return
      }
      await invalidate(item.id)
      opts.onArchived?.()
      toast.show({
        message: 'Item deleted',
        durationMs: UNDO_MS,
        action: {
          label: 'Undo',
          onPress: () => {
            items
              .restore(item.id)
              .then(() => invalidate(item.id))
              .catch((e) => toast.show({ message: describeError(e) }))
          },
        },
        onTimeout: () => {
          items
            .remove(item.id)
            .then(() => storage.remove(item.images.map((i) => i.storagePath)))
            .then(() => invalidate(item.id))
            .catch((e) => toast.show({ message: describeError(e) }))
        },
      })
    },
    [items, storage, invalidate, toast],
  )
}
```

- [ ] **Step 5: Экраны**

Create `apps/mobile/src/features/closet/ItemDetailScreen.tsx`:

```tsx
import { AVAILABILITY_LABELS, CATEGORY_LABELS } from '@meowdrobe/db'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { View } from 'react-native'
import { colorLabel } from '@/lib/colors'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { EmptyState } from '@/ui/EmptyState'
import { IconButton } from '@/ui/IconButton'
import { ListState } from '@/ui/ListState'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { confirm } from '@/ui/confirm'
import { useLocations } from '@/features/locations/useLocations'
import { itemTitle } from './ItemCard'
import { StorageImage } from './StorageImage'
import { useDeleteItem } from './useItemActions'
import { useItem } from './useItems'

export function ItemDetailScreen() {
  const t = useTheme()
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  const itemQ = useItem(id)
  const { data: locations = [] } = useLocations()
  const deleteItem = useDeleteItem()
  const item = itemQ.data ?? null
  const place = item?.locationId ? locations.find((l) => l.id === item.locationId)?.name ?? 'Unknown place' : 'No place'

  const onDelete = async () => {
    if (!item) return
    const ok = await confirm({ title: `Delete ${itemTitle(item)}?`, message: 'You can undo this for a few seconds.', confirmLabel: 'Delete', destructive: true })
    if (!ok) return
    await deleteItem(item, { onArchived: () => router.back() })
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="chevron-back" label="Back" onPress={() => router.back()} />
        {item ? (
          <View style={{ flexDirection: 'row' }}>
            <IconButton name="swap-horizontal-outline" label="Move" onPress={() => router.push({ pathname: '/item/move', params: { ids: item.id } })} />
            <IconButton name="pencil-outline" label="Edit" onPress={() => router.push({ pathname: '/closet/item/[id]/edit', params: { id: item.id } })} />
            <IconButton name="trash-outline" label="Delete" onPress={() => void onDelete()} />
          </View>
        ) : null}
      </View>
      <ListState
        status={itemQ.isPending ? 'pending' : itemQ.isError ? 'error' : item ? 'ready' : 'empty'}
        error={itemQ.error ? describeError(itemQ.error) : null}
        onRetry={() => itemQ.refetch()}
        empty={<EmptyState title="This item is gone." description="It was deleted or never existed." action={{ label: 'Back to Closet', onPress: () => router.replace('/closet') }} />}
        skeletonRows={2}
      >
        {item ? (
          <View style={{ gap: t.spacing(4), marginTop: t.spacing(2) }}>
            {item.images[0] ? (
              <StorageImage path={item.images[0].storagePath} alt={itemTitle(item)} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: t.radius.card }} />
            ) : (
              <View style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: t.radius.card, backgroundColor: t.colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="secondary">No photo yet</Text>
              </View>
            )}
            <Text variant="label">{CATEGORY_LABELS[item.category]}</Text>
            <Text variant="display">{itemTitle(item)}</Text>
            <Card style={{ gap: t.spacing(2) }}>
              <Row label="Place" value={place} />
              <Row label="Status" value={AVAILABILITY_LABELS[item.availability]} />
              {item.primaryColor ? <Row label="Colour" value={colorLabel(item.primaryColor) ?? item.primaryColor} /> : null}
              {item.brand ? <Row label="Brand" value={item.brand} /> : null}
              {item.notes ? <Row label="Notes" value={item.notes} /> : null}
              {item.sourceSnapshotId ? <Button label="Open the photo it came from" variant="ghost" onPress={() => router.push({ pathname: '/closet/snapshot/[id]', params: { id: item.sourceSnapshotId! } })} /> : null}
            </Card>
          </View>
        ) : null}
      </ListState>
    </Screen>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text variant="label">{label}</Text>
      <Text variant="body">{value}</Text>
    </View>
  )
}
```

Create `apps/mobile/src/features/closet/ItemEditScreen.tsx`:

```tsx
import { AVAILABILITY, AVAILABILITY_LABELS, type Availability } from '@meowdrobe/db'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { IconButton } from '@/ui/IconButton'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { useLocations } from '@/features/locations/useLocations'
import { ItemForm, emptyItemForm, validateItemForm, type ItemFormValue } from './ItemForm'
import { useUpdateItem } from './useItemActions'
import { useItem } from './useItems'

export function ItemEditScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const { id } = useLocalSearchParams<{ id: string }>()
  const itemQ = useItem(id)
  const { data: locations = [] } = useLocations()
  const update = useUpdateItem()
  const [form, setForm] = useState<ItemFormValue>(emptyItemForm())
  const [availability, setAvailability] = useState<Availability>('available')
  const [error, setError] = useState<string | null>(null)
  const [loadedId, setLoadedId] = useState<string | null>(null)

  useEffect(() => {
    const item = itemQ.data
    if (!item || loadedId === item.id) return
    setForm({ name: item.name, category: item.category, primaryColor: item.primaryColor, locationId: item.locationId, brand: item.brand ?? '', notes: item.notes ?? '' })
    setAvailability(item.availability)
    setLoadedId(item.id)
  }, [itemQ.data, loadedId])

  const save = () => {
    const v = validateItemForm(form)
    if (!v.ok) {
      setError(v.error)
      return
    }
    setError(null)
    update.mutate(
      { id, patch: { ...v.data, availability } },
      { onSuccess: () => { toast.show({ message: 'Saved' }); router.back() }, onError: (e) => setError(describeError(e)) },
    )
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="chevron-back" label="Back" onPress={() => router.back()} />
        <Text variant="title">Edit item</Text>
        <View style={{ width: t.touchTarget }} />
      </View>
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(4) }}>
        <ItemForm value={form} onChange={setForm} locations={locations} error={error} />
        <View style={{ gap: t.spacing(2) }}>
          <Text variant="label">Status</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
            {AVAILABILITY.map((a) => (
              <Chip key={a} label={AVAILABILITY_LABELS[a]} selected={availability === a} onPress={() => setAvailability(a)} />
            ))}
          </View>
        </View>
        <Button label="Save" onPress={save} loading={update.isPending} />
      </View>
    </Screen>
  )
}
```

Create `apps/mobile/src/features/closet/MoveScreen.tsx`:

```tsx
import { useLocalSearchParams, useRouter } from 'expo-router'
import { View } from 'react-native'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Chip } from '@/ui/Chip'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { useLocations } from '@/features/locations/useLocations'
import { useMoveItems } from './useItemActions'

/** Form sheet «Move to…». Параметр `ids`: id вещей через запятую. */
export function MoveScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const { ids = '' } = useLocalSearchParams<{ ids?: string }>()
  const itemIds = ids.split(',').filter(Boolean)
  const { data: locations = [] } = useLocations()
  const move = useMoveItems()

  const pick = (locationId: string | null) => {
    move.mutate(
      { ids: itemIds, locationId },
      {
        onSuccess: () => {
          toast.show({ message: itemIds.length === 1 ? 'Moved' : `${itemIds.length} items moved` })
          router.back()
        },
        onError: (e) => toast.show({ message: describeError(e) }),
      },
    )
  }

  return (
    <Screen scroll={false}>
      <Text variant="title">Move to</Text>
      <Text variant="secondary" style={{ marginTop: t.spacing(1) }}>{`${itemIds.length} ${itemIds.length === 1 ? 'item' : 'items'}`}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2), marginTop: t.spacing(4) }}>
        {locations.map((l) => (
          <Chip key={l.id} label={l.name} onPress={() => pick(l.id)} />
        ))}
        <Chip label="No place" onPress={() => pick(null)} />
      </View>
      {locations.length === 0 ? <Text variant="secondary" style={{ marginTop: t.spacing(4) }}>You have no places yet. Add one in Closet → Places.</Text> : null}
    </Screen>
  )
}
```

Create маршруты:

`apps/mobile/app/(tabs)/closet/item/[id]/index.tsx`:

```tsx
import { ItemDetailScreen } from '@/features/closet/ItemDetailScreen'
export default ItemDetailScreen
```

`apps/mobile/app/(tabs)/closet/item/[id]/edit.tsx`:

```tsx
import { ItemEditScreen } from '@/features/closet/ItemEditScreen'
export default ItemEditScreen
```

`apps/mobile/app/item/move.tsx`:

```tsx
import { MoveScreen } from '@/features/closet/MoveScreen'
export default MoveScreen
```

- [ ] **Step 6: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: item-detail (5) PASS, всего 60; typecheck чистый. Если `router.back()` в `renderRouter` без истории бросает предупреждение, в тесте удаления открыть `/closet` первым и перейти в карточку нажатием на «Black coat» вместо `initialUrl: '/closet/item/coat'`; отметить в отчёте. Если fake timers конфликтуют с `waitFor` react-query, оставить реальные таймеры и в тесте вызвать `onTimeout` через `jest.spyOn(global, 'setTimeout')`‑перехват, объяснив в отчёте.

- [ ] **Step 7: Коммит**

```bash
git add apps/mobile
git commit -m "Приложение: карточка вещи, редактирование, перенос между местами, удаление с Undo

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 8: Добавление одной вещи: выбор способа, проверка карточки, сохранение с повтором

**Files:**
- Create: `apps/mobile/src/features/intake/IntakeProvider.tsx`, `apps/mobile/src/features/intake/saveItem.ts`, `apps/mobile/src/features/intake/useSaveItem.ts`, `apps/mobile/src/features/intake/IntakeChooseScreen.tsx`, `apps/mobile/src/features/intake/IntakeReviewScreen.tsx`, `apps/mobile/app/intake/choose.tsx`, `apps/mobile/app/intake/review.tsx`
- Modify: `apps/mobile/app/_layout.tsx` (обернуть Stack в `IntakeProvider`), `apps/mobile/src/test/renderApp.tsx` (добавить `IntakeProvider` в провайдеры по умолчанию)
- Test: `apps/mobile/__tests__/intake-single-test.tsx`, `apps/mobile/__tests__/save-item-test.ts`

**Interfaces:**
- Consumes: `Repos.media`, `Repos.newId`, `itemImagePath`, `ItemForm`, `validateItemForm`, `emptyItemForm`, `useLocations`, `useProfile`, `useToast`, `describeError`, `qk`.
- Produces: `IntakeProvider`, `useIntake(): IntakeApi` где
  `IntakeApi = { session: IntakeSession | null; start(s: Omit<IntakeSession,'index'|'saved'>): void; current(): PickedImage | null; advance(): void; skip(): void; finish(): void; getPrepared(img: PickedImage): Promise<PreparedImage> }`,
  `IntakeSession = { mode: 'single' | 'batch' | 'snapshot'; images: PickedImage[]; index: number; saved: number; source: ItemSource; sourceSnapshotId: string | null; defaultLocationId: string | null }`;
  `saveItem(repos, input, resume?): Promise<Item>` с `ItemSaveError { progress: SaveProgress }`; `useSaveItem()`; экраны `IntakeChooseScreen`, `IntakeReviewScreen`.

- [ ] **Step 1: Падающий тест сохранения с повтором**

Create `apps/mobile/__tests__/save-item-test.ts`:

```ts
import { createMemoryRepos } from '@/data/repos/memory'
import { ItemSaveError, saveItem } from '@/features/intake/saveItem'

const form = { name: 'Coat', category: 'outerwear' as const, primaryColor: null, locationId: null, brand: null, notes: null }
const image = { bytes: new Uint8Array([1, 2]), width: 1200, height: 1600, contentType: 'image/jpeg' as const }

test('creates the item, uploads the photo under the owner folder and links it', async () => {
  const repos = createMemoryRepos({ ownerId: 'me' })
  const item = await saveItem(repos, { form, source: 'photo', sourceSnapshotId: null, image })
  expect(item.images).toHaveLength(1)
  expect(item.images[0].storagePath).toBe(`me/items/${item.id}/${item.images[0].id}.jpg`)
  expect(repos.state.objects.has(item.images[0].storagePath)).toBe(true)
})

test('upload failure keeps the created item and a retry with the progress does not create a second one', async () => {
  const repos = createMemoryRepos({ ownerId: 'me' })
  repos.failNext('storage.upload', 'Network request failed')
  let progress: ItemSaveError['progress'] | null = null
  try {
    await saveItem(repos, { form, source: 'photo', sourceSnapshotId: null, image })
  } catch (e) {
    expect(e).toBeInstanceOf(ItemSaveError)
    progress = (e as ItemSaveError).progress
    expect((e as ItemSaveError).message).toBe("You're offline. Try again when you're back online")
  }
  expect(progress?.itemId).toBeTruthy()
  expect(repos.state.items).toHaveLength(1)
  const item = await saveItem(repos, { form, source: 'photo', sourceSnapshotId: null, image }, progress!)
  expect(repos.state.items).toHaveLength(1)
  expect(item.id).toBe(progress!.itemId)
  expect(item.images).toHaveLength(1)
})

test('without a photo only the row is created with the given source', async () => {
  const repos = createMemoryRepos({ ownerId: 'me' })
  const item = await saveItem(repos, { form, source: 'manual', sourceSnapshotId: null, image: null })
  expect(item.source).toBe('manual')
  expect(repos.state.objects.size).toBe(0)
})
```

- [ ] **Step 2: Падающий тест экранов**

Create `apps/mobile/__tests__/intake-single-test.tsx`:

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Linking } from 'react-native'
import Closet from '@app/(tabs)/closet/index'
import Choose from '@app/intake/choose'
import Review from '@app/intake/review'
import { renderApp } from '@/test/renderApp'
import { makeLocation, pickedImage } from '@/test/fixtures'

const routes = { '(tabs)/closet/index': Closet, 'intake/choose': Choose, 'intake/review': Review }
const seed = { locations: [makeLocation({ id: 'home', name: 'Home' }), makeLocation({ id: 'bag', name: 'Suitcase' })], profile: { currentLocationId: 'home' } }

test('take a photo → review with current place preselected → save → item appears in Closet', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { camera: [pickedImage()] } })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Take a photo' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  expect(screen.getByRole('button', { name: 'Home', selected: true })).toBeOnTheScreen()
  fireEvent.press(screen.getByRole('button', { name: 'Shoes' }))
  fireEvent.changeText(screen.getByLabelText('Name'), 'Chelsea boots')
  fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(repos.state.items).toHaveLength(1))
  expect(repos.state.items[0]).toMatchObject({ name: 'Chelsea boots', category: 'shoes', locationId: 'home', source: 'photo' })
  expect(repos.state.items[0].images).toHaveLength(1)
  expect(repos.state.objects.size).toBe(1)
  await waitFor(() => expect(screen.getByText('Added to your wardrobe')).toBeOnTheScreen())
})

test('camera denied shows a toast with a Settings action and stays on the chooser', async () => {
  const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue()
  await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { camera: 'denied' } })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Take a photo' }))
  await waitFor(() => expect(screen.getByText('Camera access is off. Turn it on in Settings.')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Settings' }))
  expect(openSettings).toHaveBeenCalled()
  expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen()
  openSettings.mockRestore()
})

test('save without a category shows the validation text and nothing is created', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { camera: [pickedImage()] } })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Take a photo' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByText('Pick a category')).toBeOnTheScreen())
  expect(repos.state.items).toHaveLength(0)
})

test('upload failure keeps the card with Retry; retry attaches the photo to the same item', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { camera: [pickedImage()] } })
  repos.failNext('storage.upload', 'Network request failed')
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Take a photo' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Tops' }))
  fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByText("You're offline. Try again when you're back online")).toBeOnTheScreen())
  expect(repos.state.items).toHaveLength(1)
  expect(repos.state.items[0].images).toHaveLength(0)
  fireEvent.press(screen.getByRole('button', { name: 'Retry' }))
  await waitFor(() => expect(screen.getByText('Added to your wardrobe')).toBeOnTheScreen())
  expect(repos.state.items).toHaveLength(1)
  expect(repos.state.items[0].images).toHaveLength(1)
})

test('add without a photo creates a manual item', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Add without a photo' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  expect(screen.getByText('No photo')).toBeOnTheScreen()
  fireEvent.press(screen.getByRole('button', { name: 'Bags' }))
  fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(repos.state.items).toHaveLength(1))
  expect(repos.state.items[0].source).toBe('manual')
})
```

- [ ] **Step 3: Убедиться, что падают**

Run: `npm run mobile:test -- save-item intake-single`
Expected: FAIL, модули не найдены.

- [ ] **Step 4: saveItem**

Create `apps/mobile/src/features/intake/saveItem.ts`:

```ts
import type { ItemSource } from '@meowdrobe/db'
import type { Repos } from '@/data/repos/types'
import type { Item, PreparedImage } from '@/data/types'
import { describeError } from '@/lib/errors'
import { itemImagePath } from '@/lib/storage-paths'
import type { ValidItemForm } from '@/features/closet/ItemForm'

export interface SaveProgress {
  itemId: string | null
  uploaded: { imageId: string; path: string; width: number; height: number } | null
}

export class ItemSaveError extends Error {
  constructor(message: string, public progress: SaveProgress, public cause: unknown) {
    super(message)
    this.name = 'ItemSaveError'
  }
}

export interface SaveItemInput {
  form: ValidItemForm
  source: ItemSource
  sourceSnapshotId: string | null
  image: PreparedImage | null
}

/**
 * Создаёт вещь и (если есть) загружает фото. Шаги идемпотентны через `resume`:
 * повтор после ошибки не создаёт вторую строку и не заливает файл второй раз.
 */
export async function saveItem(repos: Repos, input: SaveItemInput, resume: SaveProgress = { itemId: null, uploaded: null }): Promise<Item> {
  const progress: SaveProgress = { ...resume }
  try {
    if (!progress.itemId) {
      const created = await repos.items.create({
        name: input.form.name,
        category: input.form.category,
        primaryColor: input.form.primaryColor,
        locationId: input.form.locationId,
        brand: input.form.brand,
        notes: input.form.notes,
        source: input.source,
        sourceSnapshotId: input.sourceSnapshotId,
      })
      progress.itemId = created.id
    }
    const itemId = progress.itemId
    if (input.image) {
      if (!progress.uploaded) {
        const imageId = repos.newId()
        const path = itemImagePath(repos.ownerId, itemId, imageId)
        await repos.storage.upload(path, input.image)
        progress.uploaded = { imageId, path, width: input.image.width, height: input.image.height }
      }
      await repos.items.addImage(itemId, { id: progress.uploaded.imageId, storagePath: progress.uploaded.path, width: progress.uploaded.width, height: progress.uploaded.height })
    }
    const item = await repos.items.get(itemId)
    if (!item) throw new Error('Item disappeared after saving')
    return item
  } catch (e) {
    throw new ItemSaveError(describeError(e), progress, e)
  }
}
```

- [ ] **Step 5: IntakeProvider**

Create `apps/mobile/src/features/intake/IntakeProvider.tsx`:

```tsx
import type { ItemSource } from '@meowdrobe/db'
import { createContext, useCallback, useContext, useMemo, useRef, useState, type PropsWithChildren } from 'react'
import { useRepos } from '@/data/DataProvider'
import type { PickedImage, PreparedImage } from '@/data/types'

export type IntakeMode = 'single' | 'batch' | 'snapshot'

export interface IntakeSession {
  mode: IntakeMode
  /** Для single без фото и для вещи из снимка массив пустой. */
  images: PickedImage[]
  index: number
  saved: number
  source: ItemSource
  sourceSnapshotId: string | null
  defaultLocationId: string | null
}

export interface IntakeApi {
  session: IntakeSession | null
  start: (s: Omit<IntakeSession, 'index' | 'saved'>) => void
  current: () => PickedImage | null
  /** Текущая карточка сохранена: счётчик +1, переход к следующей. */
  advance: () => void
  /** Текущая карточка пропущена: переход к следующей без счётчика. */
  skip: () => void
  finish: () => void
  /** Сжатие с кэшем по uri: вызывается заранее для следующей карточки. */
  getPrepared: (img: PickedImage) => Promise<PreparedImage>
}

const IntakeContext = createContext<IntakeApi | null>(null)

export function IntakeProvider({ children }: PropsWithChildren) {
  const { media } = useRepos()
  const [session, setSession] = useState<IntakeSession | null>(null)
  const prepared = useRef(new Map<string, Promise<PreparedImage>>())

  const start = useCallback<IntakeApi['start']>((s) => {
    prepared.current.clear()
    setSession({ ...s, index: 0, saved: 0 })
  }, [])
  const current = useCallback(() => (session ? session.images[session.index] ?? null : null), [session])
  const advance = useCallback(() => setSession((s) => (s ? { ...s, index: s.index + 1, saved: s.saved + 1 } : s)), [])
  const skip = useCallback(() => setSession((s) => (s ? { ...s, index: s.index + 1 } : s)), [])
  const finish = useCallback(() => {
    prepared.current.clear()
    setSession(null)
  }, [])
  const getPrepared = useCallback(
    (img: PickedImage) => {
      const cached = prepared.current.get(img.uri)
      if (cached) return cached
      const p = media.prepare(img).catch((e: unknown) => {
        prepared.current.delete(img.uri)
        throw e
      })
      prepared.current.set(img.uri, p)
      return p
    },
    [media],
  )

  const api = useMemo<IntakeApi>(() => ({ session, start, current, advance, skip, finish, getPrepared }), [session, start, current, advance, skip, finish, getPrepared])
  return <IntakeContext.Provider value={api}>{children}</IntakeContext.Provider>
}

export function useIntake(): IntakeApi {
  const ctx = useContext(IntakeContext)
  if (!ctx) throw new Error('useIntake must be used inside IntakeProvider')
  return ctx
}
```

Modify `apps/mobile/src/test/renderApp.tsx`: импортировать `IntakeProvider` из `@/features/intake/IntakeProvider` и обернуть `inner` в него внутри `DataProvider`:

```tsx
<DataProvider repos={repos}>
  <IntakeProvider>{inner}</IntakeProvider>
</DataProvider>
```

Modify `apps/mobile/app/_layout.tsx`: импортировать `IntakeProvider` и обернуть `<StatusBar/>` + `<Stack>` в `<IntakeProvider>…</IntakeProvider>` внутри `DataGate`.

- [ ] **Step 6: useSaveItem**

Create `apps/mobile/src/features/intake/useSaveItem.ts`:

```ts
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import { ItemSaveError, saveItem, type SaveItemInput, type SaveProgress } from './saveItem'

/** Мутация сохранения карточки с памятью о прогрессе: повтор продолжает с места ошибки. */
export function useSaveItem() {
  const repos = useRepos()
  const qc = useQueryClient()
  const progress = useRef<SaveProgress>({ itemId: null, uploaded: null })
  const mutation = useMutation({
    mutationFn: async (input: SaveItemInput) => {
      try {
        const item = await saveItem(repos, input, progress.current)
        progress.current = { itemId: null, uploaded: null }
        return item
      } catch (e) {
        if (e instanceof ItemSaveError) progress.current = e.progress
        throw e
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.items }),
  })
  const reset = () => {
    progress.current = { itemId: null, uploaded: null }
    mutation.reset()
  }
  return { ...mutation, resetProgress: reset, hasProgress: () => progress.current.itemId !== null }
}
```

- [ ] **Step 7: Экран выбора способа**

Create `apps/mobile/src/features/intake/IntakeChooseScreen.tsx`:

```tsx
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking, Pressable, View } from 'react-native'
import { useRepos } from '@/data/DataProvider'
import type { PickResult } from '@/data/types'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { useProfile } from '@/features/locations/useLocations'
import { useIntake, type IntakeMode } from './IntakeProvider'

export const BATCH_LIMIT = 20

type IconName = keyof typeof Ionicons.glyphMap

export function IntakeChooseScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const { media } = useRepos()
  const intake = useIntake()
  const { data: profile } = useProfile()
  const [busy, setBusy] = useState<string | null>(null)
  const defaultLocationId = profile?.currentLocationId ?? null

  const denied = (what: 'Camera' | 'Photo library') =>
    toast.show({ message: `${what} access is off. Turn it on in Settings.`, action: { label: 'Settings', onPress: () => void Linking.openSettings() }, durationMs: 6000 })

  const run = async (key: string, pick: () => Promise<PickResult>, mode: IntakeMode, what: 'Camera' | 'Photo library') => {
    setBusy(key)
    try {
      const res = await pick()
      if (res.status === 'denied') return denied(what)
      if (res.status === 'cancelled') return
      intake.start({ mode, images: res.images, source: mode === 'batch' ? 'batch' : what === 'Camera' ? 'photo' : 'gallery', sourceSnapshotId: null, defaultLocationId })
      router.replace('/intake/review')
    } catch (e) {
      toast.show({ message: describeError(e) })
    } finally {
      setBusy(null)
    }
  }

  const manual = () => {
    intake.start({ mode: 'single', images: [], source: 'manual', sourceSnapshotId: null, defaultLocationId })
    router.replace('/intake/review')
  }

  const options: { key: string; icon: IconName; title: string; hint: string; onPress: () => void }[] = [
    { key: 'camera', icon: 'camera-outline', title: 'Take a photo', hint: 'One item, straight from the camera', onPress: () => void run('camera', () => media.takePhoto(), 'single', 'Camera') },
    { key: 'gallery', icon: 'image-outline', title: 'Choose from photos', hint: 'One item from your library', onPress: () => void run('gallery', () => media.pickImages(1), 'single', 'Photo library') },
    { key: 'snapshot', icon: 'albums-outline', title: 'Capture several together', hint: 'A shelf, a drawer or a suitcase in one photo', onPress: () => void run('snapshot', () => media.takePhoto(), 'snapshot', 'Camera') },
    { key: 'batch', icon: 'images-outline', title: 'Add several photos', hint: `Up to ${BATCH_LIMIT} photos, one card each`, onPress: () => void run('batch', () => media.pickImages(BATCH_LIMIT), 'batch', 'Photo library') },
    { key: 'manual', icon: 'create-outline', title: 'Add without a photo', hint: 'Just the details for now', onPress: manual },
  ]

  return (
    <Screen>
      <Text variant="title">How do you want to add clothes?</Text>
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(2) }}>
        {options.map((o) => (
          <Pressable
            key={o.key}
            accessibilityRole="button"
            accessibilityLabel={o.title}
            accessibilityState={{ busy: busy === o.key, disabled: busy !== null }}
            disabled={busy !== null}
            onPress={o.onPress}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.spacing(3), minHeight: 64, padding: t.spacing(3), borderRadius: t.radius.card, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, opacity: pressed ? 0.85 : 1 })}
          >
            <Ionicons name={o.icon} size={24} color={t.colors.primary} />
            <View style={{ flex: 1 }}>
              <Text variant="body">{o.title}</Text>
              <Text variant="secondary">{o.hint}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </Screen>
  )
}
```

- [ ] **Step 8: Экран проверки карточки (single и batch; snapshot‑ветка в Task 9)**

Create `apps/mobile/src/features/intake/IntakeReviewScreen.tsx`:

```tsx
import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import type { PreparedImage } from '@/data/types'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { IconButton } from '@/ui/IconButton'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { confirm } from '@/ui/confirm'
import { ItemForm, emptyItemForm, validateItemForm, type ItemFormValue } from '@/features/closet/ItemForm'
import { useLocations } from '@/features/locations/useLocations'
import { useIntake } from './IntakeProvider'
import { SnapshotReview } from '@/features/snapshots/SnapshotReview'
import { useSaveItem } from './useSaveItem'

export function IntakeReviewScreen() {
  const intake = useIntake()
  if (!intake.session) return <NothingToAdd />
  if (intake.session.mode === 'snapshot') return <SnapshotReview />
  return <ItemReview key={intake.session.index} />
}

function NothingToAdd() {
  const router = useRouter()
  return (
    <Screen>
      <EmptyState title="Nothing to add right now." description="Pick a photo or start from the Add clothes button." action={{ label: 'Back', onPress: () => router.back() }} />
    </Screen>
  )
}

function ItemReview() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const intake = useIntake()
  const session = intake.session!
  const image = intake.current()
  const next = session.images[session.index + 1] ?? null
  const { data: locations = [] } = useLocations()
  const save = useSaveItem()
  const [form, setForm] = useState<ItemFormValue>(emptyItemForm(session.defaultLocationId))
  const [error, setError] = useState<string | null>(null)
  const isBatch = session.mode === 'batch'
  const total = session.images.length
  const remaining = total - session.index

  useEffect(() => {
    if (image) void intake.getPrepared(image).catch(() => {})
    if (next) void intake.getPrepared(next).catch(() => {})
  }, [image, next, intake])

  const closeAll = (message: string) => {
    intake.finish()
    toast.show({ message })
    router.back()
  }

  const onSaved = () => {
    if (!isBatch) return closeAll('Added to your wardrobe')
    if (session.index + 1 >= total) return closeAll(`${session.saved + 1} ${session.saved + 1 === 1 ? 'item' : 'items'} added`)
    intake.advance()
  }

  const submit = async () => {
    const v = validateItemForm(form)
    if (!v.ok) return setError(v.error)
    setError(null)
    let prepared: PreparedImage | null = null
    try {
      prepared = image ? await intake.getPrepared(image) : null
    } catch (e) {
      return setError(describeError(e))
    }
    save.mutate({ form: v.data, source: session.source, sourceSnapshotId: session.sourceSnapshotId, image: prepared }, { onSuccess: onSaved, onError: (e) => setError(describeError(e)) })
  }

  const skip = () => {
    save.resetProgress()
    if (session.index + 1 >= total) return closeAll(session.saved > 0 ? `${session.saved} ${session.saved === 1 ? 'item' : 'items'} added` : 'Nothing added')
    intake.skip()
  }

  const close = async () => {
    if (isBatch && remaining > 0) {
      const ok = await confirm({ title: `Discard ${remaining} remaining ${remaining === 1 ? 'photo' : 'photos'}?`, message: session.saved > 0 ? `${session.saved} saved ${session.saved === 1 ? 'item stays' : 'items stay'} in your wardrobe.` : undefined, confirmLabel: 'Discard', destructive: true })
      if (!ok) return
    }
    intake.finish()
    router.back()
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="close" label="Close" onPress={() => void close()} />
        {isBatch ? <Text variant="label">{`${session.index + 1} of ${total}`}</Text> : null}
        <View style={{ width: t.touchTarget }} />
      </View>
      {image ? (
        <Image source={{ uri: image.uri }} contentFit="cover" accessibilityLabel="Photo preview" style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: t.radius.card, marginTop: t.spacing(2) }} />
      ) : (
        <View style={{ width: '100%', height: 120, borderRadius: t.radius.card, backgroundColor: t.colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginTop: t.spacing(2) }}>
          <Text variant="secondary">No photo</Text>
        </View>
      )}
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(4) }}>
        <ItemForm value={form} onChange={setForm} locations={locations} error={error} />
        <Button label={save.isError && save.hasProgress() ? 'Retry' : 'Save'} onPress={() => void submit()} loading={save.isPending} />
        {isBatch ? <Button label="Skip this photo" variant="ghost" onPress={skip} disabled={save.isPending} /> : null}
      </View>
    </Screen>
  )
}
```

`SnapshotReview` появляется в Task 9. До него создать заглушку `apps/mobile/src/features/snapshots/SnapshotReview.tsx`:

```tsx
export function SnapshotReview() {
  return null
}
```

Create `apps/mobile/app/intake/choose.tsx`:

```tsx
import { IntakeChooseScreen } from '@/features/intake/IntakeChooseScreen'
export default IntakeChooseScreen
```

Create `apps/mobile/app/intake/review.tsx`:

```tsx
import { IntakeReviewScreen } from '@/features/intake/IntakeReviewScreen'
export default IntakeReviewScreen
```

- [ ] **Step 9: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: save-item (3), intake-single (5) PASS, всего 68; typecheck чистый. Тест «Added to your wardrobe» ждёт тост после `router.back()`: в `renderRouter` без предыдущего экрана `back()` остаётся на месте, тост виден.

- [ ] **Step 10: Коммит**

```bash
git add apps/mobile
git commit -m "Приложение: добавление вещи — выбор способа, карточка проверки, идемпотентное сохранение с повтором

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 9: Групповые снимки: съёмка, полка в Closet, страница снимка, вещь из снимка

**Files:**
- Create: `apps/mobile/src/features/snapshots/useSnapshots.ts`, `apps/mobile/src/features/snapshots/SnapshotReview.tsx` (заменить заглушку), `apps/mobile/src/features/snapshots/SnapshotShelf.tsx` (заменить заглушку), `apps/mobile/src/features/snapshots/SnapshotScreen.tsx`, `apps/mobile/app/(tabs)/closet/snapshot/[id].tsx`
- Test: `apps/mobile/__tests__/snapshots-test.tsx`

**Interfaces:**
- Consumes: `useIntake`, `snapshotPath`, `StorageImage`, `useItems`, `useLocations`, `useProfile`, `confirm`, `useToast`, `ItemCard`.
- Produces: `useSnapshots()`, `useSnapshot(id)`, `useCreateSnapshot()`, `useRemoveSnapshot()`, `SnapshotReview`, `SnapshotShelf({ locationId })`, `SnapshotScreen`.

- [ ] **Step 1: Падающий тест**

Create `apps/mobile/__tests__/snapshots-test.tsx`:

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'
import Closet from '@app/(tabs)/closet/index'
import SnapshotPage from '@app/(tabs)/closet/snapshot/[id]'
import Choose from '@app/intake/choose'
import Review from '@app/intake/review'
import { renderApp } from '@/test/renderApp'
import { makeItem, makeLocation, makeSnapshot, pickedImage } from '@/test/fixtures'

const routes = { '(tabs)/closet/index': Closet, '(tabs)/closet/snapshot/[id]': SnapshotPage, 'intake/choose': Choose, 'intake/review': Review }
const home = makeLocation({ id: 'home', name: 'Home' })

afterEach(() => jest.restoreAllMocks())

test('capture several together → snapshot saved with place and note → opens the snapshot page', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed: { locations: [home], profile: { currentLocationId: 'home' } }, media: { camera: [pickedImage()] } })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Capture several together' }))
  await waitFor(() => expect(screen.getByText("Items on this photo aren't searchable until you add them one by one")).toBeOnTheScreen())
  fireEvent.changeText(screen.getByLabelText('Note'), 'Top shelf')
  fireEvent.press(screen.getByRole('button', { name: 'Save snapshot' }))
  await waitFor(() => expect(repos.state.snapshots).toHaveLength(1))
  expect(repos.state.snapshots[0]).toMatchObject({ locationId: 'home', note: 'Top shelf' })
  expect(repos.state.snapshots[0].storagePath).toBe(`me/snapshots/${repos.state.snapshots[0].id}.jpg`)
  expect(repos.state.objects.has(repos.state.snapshots[0].storagePath)).toBe(true)
  await waitFor(() => expect(screen.getByText('Top shelf')).toBeOnTheScreen())
})

test('snapshot review without places explains how to create one and cannot save', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', media: { camera: [pickedImage()] } })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Capture several together' }))
  await waitFor(() => expect(screen.getByText('A snapshot needs a place. Add one first.')).toBeOnTheScreen())
  expect(screen.queryByRole('button', { name: 'Save snapshot' })).toBeNull()
  expect(repos.state.snapshots).toHaveLength(0)
})

test('closet shows a snapshot shelf for the selected place only', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/closet', seed: { locations: [home, makeLocation({ id: 'bag', name: 'Suitcase' })], snapshots: [makeSnapshot({ id: 's1', locationId: 'home', note: 'Drawer' })], items: [makeItem({ locationId: 'home' })] } })
  await repos.storage.upload('me/snapshots/s1.jpg', { bytes: new Uint8Array([1]), width: 1, height: 1, contentType: 'image/jpeg' })
  await waitFor(() => expect(screen.getByText('1 item')).toBeOnTheScreen())
  expect(screen.queryByText('Snapshots')).toBeNull()
  fireEvent.press(screen.getByRole('button', { name: 'Home' }))
  await waitFor(() => expect(screen.getByText('Snapshots')).toBeOnTheScreen())
  expect(screen.getByLabelText('Snapshot: Drawer')).toBeOnTheScreen()
  fireEvent.press(screen.getByRole('button', { name: 'Suitcase' }))
  await waitFor(() => expect(screen.queryByText('Snapshots')).toBeNull())
})

test('snapshot page lists derived items, adds an item from the photo and deletes with confirmation', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const { repos } = await renderApp(routes, { initialUrl: '/closet/snapshot/s1', seed: { locations: [home], snapshots: [makeSnapshot({ id: 's1', locationId: 'home', note: 'Drawer' })], items: [makeItem({ id: 'sock', name: 'Socks', category: 'other', sourceSnapshotId: 's1', locationId: 'home' })] } })
  await waitFor(() => expect(screen.getByText('Drawer')).toBeOnTheScreen())
  expect(screen.getByLabelText('Socks')).toBeOnTheScreen()

  fireEvent.press(screen.getByRole('button', { name: 'Add item from this photo' }))
  await waitFor(() => expect(screen.getByLabelText('Name')).toBeOnTheScreen())
  expect(screen.getByText('No photo')).toBeOnTheScreen()
  fireEvent.press(screen.getByRole('button', { name: 'Tops' }))
  fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(repos.state.items).toHaveLength(2))
  expect(repos.state.items[1]).toMatchObject({ source: 'snapshot', sourceSnapshotId: 's1', locationId: 'home' })

  await waitFor(() => expect(screen.getByRole('button', { name: 'Delete snapshot' })).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Delete snapshot' }))
  await waitFor(() => expect(repos.state.snapshots).toHaveLength(0))
  expect(repos.state.items.every((i) => i.sourceSnapshotId === null)).toBe(true)
})
```

- [ ] **Step 2: Убедиться, что падает**

Run: `npm run mobile:test -- snapshots`
Expected: FAIL (нет маршрута снимка, `SnapshotReview` возвращает null).

- [ ] **Step 3: Хуки снимков**

Create `apps/mobile/src/features/snapshots/useSnapshots.ts`:

```ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import type { PreparedImage, Snapshot } from '@/data/types'
import { snapshotPath } from '@/lib/storage-paths'

export function useSnapshots() {
  const { snapshots } = useRepos()
  return useQuery({ queryKey: qk.snapshots, queryFn: () => snapshots.list() })
}

export function useSnapshot(id: string) {
  const { snapshots } = useRepos()
  return useQuery({ queryKey: qk.snapshot(id), queryFn: () => snapshots.get(id) })
}

/** Загружает фото и создаёт строку снимка; id генерируется заранее, чтобы путь в Storage был известен. */
export function useCreateSnapshot() {
  const repos = useRepos()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { locationId: string; note: string | null; image: PreparedImage }): Promise<Snapshot> => {
      const id = repos.newId()
      const path = snapshotPath(repos.ownerId, id)
      await repos.storage.upload(path, input.image)
      return repos.snapshots.create({ id, locationId: input.locationId, storagePath: path, width: input.image.width, height: input.image.height, note: input.note })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.snapshots }),
  })
}

export function useRemoveSnapshot() {
  const repos = useRepos()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (snapshot: Snapshot) => {
      await repos.snapshots.remove(snapshot.id)
      await repos.storage.remove([snapshot.storagePath])
    },
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: qk.snapshots }), qc.invalidateQueries({ queryKey: qk.items })]),
  })
}
```

- [ ] **Step 4: SnapshotReview**

Replace `apps/mobile/src/features/snapshots/SnapshotReview.tsx`:

```tsx
import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { Field } from '@/ui/Field'
import { IconButton } from '@/ui/IconButton'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { useIntake } from '@/features/intake/IntakeProvider'
import { useLocations } from '@/features/locations/useLocations'
import { useCreateSnapshot } from './useSnapshots'

export function SnapshotReview() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const intake = useIntake()
  const session = intake.session!
  const image = intake.current()
  const { data: locations = [] } = useLocations()
  const create = useCreateSnapshot()
  const [locationId, setLocationId] = useState<string | null>(session.defaultLocationId)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (image) void intake.getPrepared(image).catch(() => {})
  }, [image, intake])

  const close = () => {
    intake.finish()
    router.back()
  }

  const submit = async () => {
    if (!image) return setError('No photo to save')
    const target = locationId ?? locations[0]?.id ?? null
    if (!target) return setError('A snapshot needs a place. Add one first.')
    setError(null)
    try {
      const prepared = await intake.getPrepared(image)
      create.mutate(
        { locationId: target, note: note.trim() || null, image: prepared },
        {
          onSuccess: (snap) => {
            intake.finish()
            toast.show({ message: 'Snapshot saved' })
            router.replace({ pathname: '/closet/snapshot/[id]', params: { id: snap.id } })
          },
          onError: (e) => setError(describeError(e)),
        },
      )
    } catch (e) {
      setError(describeError(e))
    }
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="close" label="Close" onPress={close} />
        <Text variant="title">Several items together</Text>
        <View style={{ width: t.touchTarget }} />
      </View>
      {image ? <Image source={{ uri: image.uri }} contentFit="cover" accessibilityLabel="Photo preview" style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: t.radius.card, marginTop: t.spacing(2) }} /> : null}
      <Text variant="secondary" style={{ marginTop: t.spacing(3) }}>Items on this photo aren't searchable until you add them one by one</Text>
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(4) }}>
        <View style={{ gap: t.spacing(2) }}>
          <Text variant="label">Place</Text>
          {locations.length === 0 ? (
            <View style={{ gap: t.spacing(2) }}>
              <Text variant="body">A snapshot needs a place. Add one first.</Text>
              <Button label="Go to Places" variant="secondary" onPress={() => { intake.finish(); router.replace('/closet/locations') }} />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
              {locations.map((l) => (
                <Chip key={l.id} label={l.name} selected={(locationId ?? locations[0]?.id) === l.id} onPress={() => setLocationId(l.id)} />
              ))}
            </View>
          )}
        </View>
        <Field label="Note" value={note} onChangeText={setNote} placeholder="Top shelf, winter box…" />
        {error ? <Text variant="secondary" style={{ color: t.colors.danger }}>{error}</Text> : null}
        {locations.length > 0 ? <Button label="Save snapshot" onPress={() => void submit()} loading={create.isPending} /> : null}
      </View>
    </Screen>
  )
}
```

- [ ] **Step 5: Полка и страница снимка**

Replace `apps/mobile/src/features/snapshots/SnapshotShelf.tsx`:

```tsx
import { useRouter } from 'expo-router'
import { Pressable, ScrollView, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from '@/ui/Text'
import { StorageImage } from '@/features/closet/StorageImage'
import { useSnapshots } from './useSnapshots'

export function SnapshotShelf({ locationId }: { locationId: string }) {
  const t = useTheme()
  const router = useRouter()
  const { data: all = [] } = useSnapshots()
  const list = all.filter((s) => s.locationId === locationId)
  if (list.length === 0) return null
  return (
    <View style={{ gap: t.spacing(2) }}>
      <Text variant="title">Snapshots</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(2) }}>
        {list.map((s) => (
          <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={`Snapshot: ${s.note ?? 'no note'}`} onPress={() => router.push({ pathname: '/closet/snapshot/[id]', params: { id: s.id } })}>
            <StorageImage path={s.storagePath} alt={s.note ?? 'Snapshot'} style={{ width: 120, height: 90, borderRadius: t.radius.card }} />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  )
}
```

Create `apps/mobile/src/features/snapshots/SnapshotScreen.tsx`:

```tsx
import { useLocalSearchParams, useRouter } from 'expo-router'
import { View } from 'react-native'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { IconButton } from '@/ui/IconButton'
import { ListState } from '@/ui/ListState'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { confirm } from '@/ui/confirm'
import { ItemCard } from '@/features/closet/ItemCard'
import { StorageImage } from '@/features/closet/StorageImage'
import { useItems } from '@/features/closet/useItems'
import { useIntake } from '@/features/intake/IntakeProvider'
import { useLocations } from '@/features/locations/useLocations'
import { useRemoveSnapshot, useSnapshot } from './useSnapshots'

export function SnapshotScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const intake = useIntake()
  const { id } = useLocalSearchParams<{ id: string }>()
  const snapQ = useSnapshot(id)
  const { data: locations = [] } = useLocations()
  const { data: items = [] } = useItems()
  const remove = useRemoveSnapshot()
  const snap = snapQ.data ?? null
  const derived = items.filter((i) => i.sourceSnapshotId === id)
  const place = snap ? locations.find((l) => l.id === snap.locationId)?.name ?? 'Unknown place' : ''

  const addFromPhoto = () => {
    if (!snap) return
    intake.start({ mode: 'single', images: [], source: 'snapshot', sourceSnapshotId: snap.id, defaultLocationId: snap.locationId })
    router.push('/intake/review')
  }

  const onDelete = async () => {
    if (!snap) return
    const ok = await confirm({ title: 'Delete this snapshot?', message: derived.length > 0 ? `${derived.length} ${derived.length === 1 ? 'item' : 'items'} added from it stay in your wardrobe.` : 'This cannot be undone.', confirmLabel: 'Delete', destructive: true })
    if (!ok) return
    remove.mutate(snap, { onSuccess: () => { toast.show({ message: 'Snapshot deleted' }); router.back() }, onError: (e) => toast.show({ message: describeError(e) }) })
  }

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton name="chevron-back" label="Back" onPress={() => router.back()} />
        {snap ? <IconButton name="trash-outline" label="Delete snapshot" onPress={() => void onDelete()} /> : null}
      </View>
      <ListState
        status={snapQ.isPending ? 'pending' : snapQ.isError ? 'error' : snap ? 'ready' : 'empty'}
        error={snapQ.error ? describeError(snapQ.error) : null}
        onRetry={() => snapQ.refetch()}
        empty={<EmptyState title="This snapshot is gone." action={{ label: 'Back to Closet', onPress: () => router.replace('/closet') }} />}
        skeletonRows={2}
      >
        {snap ? (
          <View style={{ gap: t.spacing(4), marginTop: t.spacing(2) }}>
            <StorageImage path={snap.storagePath} alt={snap.note ?? 'Snapshot'} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: t.radius.card }} />
            <Text variant="label">{place}</Text>
            <Text variant="display">{snap.note ?? 'Snapshot'}</Text>
            <Text variant="secondary">Items on this photo aren't searchable until you add them one by one</Text>
            <Button label="Add item from this photo" onPress={addFromPhoto} />
            <Text variant="title">{`Added from this photo · ${derived.length}`}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(3) }}>
              {derived.map((item) => (
                <View key={item.id} style={{ width: '47%' }}>
                  <ItemCard item={item} onPress={() => router.push({ pathname: '/closet/item/[id]', params: { id: item.id } })} />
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

Create `apps/mobile/app/(tabs)/closet/snapshot/[id].tsx`:

```tsx
import { SnapshotScreen } from '@/features/snapshots/SnapshotScreen'
export default SnapshotScreen
```

- [ ] **Step 6: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: snapshots (4) PASS, всего 72; typecheck чистый.

- [ ] **Step 7: Коммит**

```bash
git add apps/mobile
git commit -m "Приложение: групповые снимки — съёмка с местом и заметкой, полка в Closet, страница снимка, вещь из снимка

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 10: Пакетный импорт: очередь карточек, прогресс, пропуск, закрытие с подтверждением

**Files:**
- Modify: ничего нового в коде, кроме проверок ниже; логика очереди уже в `IntakeProvider` и `IntakeReviewScreen` (Task 8). Задача добавляет тесты поведения очереди и правит найденные расхождения.
- Test: `apps/mobile/__tests__/intake-batch-test.tsx`

**Interfaces:**
- Consumes: `IntakeChooseScreen` («Add several photos» → `media.pickImages(20)`), `IntakeReviewScreen` (режим batch), `confirm`.

- [ ] **Step 1: Падающий тест**

Create `apps/mobile/__tests__/intake-batch-test.tsx`:

```tsx
import { fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Alert } from 'react-native'
import Closet from '@app/(tabs)/closet/index'
import Choose from '@app/intake/choose'
import Review from '@app/intake/review'
import { renderApp } from '@/test/renderApp'
import { makeLocation, pickedImage } from '@/test/fixtures'

const routes = { '(tabs)/closet/index': Closet, 'intake/choose': Choose, 'intake/review': Review }
const seed = { locations: [makeLocation({ id: 'home', name: 'Home' })], profile: { currentLocationId: 'home' } }
const photos = [pickedImage(), pickedImage(), pickedImage()]

afterEach(() => jest.restoreAllMocks())

async function openBatch() {
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Add several photos' }))
  await waitFor(() => expect(screen.getByText('1 of 3')).toBeOnTheScreen())
}

async function saveCurrent(category: string) {
  fireEvent.press(screen.getByRole('button', { name: category }))
  fireEvent.press(screen.getByRole('button', { name: 'Save' }))
}

test('queue walks through the photos with progress, skip and a final count', async () => {
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { library: photos } })
  await openBatch()
  await saveCurrent('Tops')
  await waitFor(() => expect(screen.getByText('2 of 3')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Skip this photo' }))
  await waitFor(() => expect(screen.getByText('3 of 3')).toBeOnTheScreen())
  await saveCurrent('Shoes')
  await waitFor(() => expect(screen.getByText('2 items added')).toBeOnTheScreen())
  expect(repos.state.items.map((i) => i.category).sort()).toEqual(['shoes', 'tops'])
  expect(repos.state.items.every((i) => i.source === 'batch' && i.images.length === 1)).toBe(true)
})

test('closing on the 3rd card keeps the 2 saved items, asks to discard the rest, and the queue is empty afterwards', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style !== 'cancel')?.onPress?.())
  const { repos } = await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { library: photos } })
  await openBatch()
  await saveCurrent('Tops')
  await waitFor(() => expect(screen.getByText('2 of 3')).toBeOnTheScreen())
  await saveCurrent('Bags')
  await waitFor(() => expect(screen.getByText('3 of 3')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('Discard 1 remaining photo?', expect.stringContaining('2 saved items stay'), expect.anything(), expect.anything()))
  await waitFor(() => expect(screen.queryByText('3 of 3')).toBeNull())
  expect(repos.state.items).toHaveLength(2)
  await waitFor(() => expect(screen.getByText('Nothing to add right now.')).toBeOnTheScreen())
})

test('cancelling the discard keeps the queue where it was', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.style === 'cancel')?.onPress?.())
  await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { library: photos } })
  await openBatch()
  fireEvent.press(screen.getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(Alert.alert).toHaveBeenCalled())
  expect(screen.getByText('1 of 3')).toBeOnTheScreen()
})

test('library limited to 20 photos and a failed compression shows the error on the card', async () => {
  const many = Array.from({ length: 25 }, () => pickedImage())
  // Карточка префетчит сжатие при открытии, поэтому первая ошибка уходит в префетч, вторая — в Save.
  await renderApp(routes, { initialUrl: '/intake/choose', seed, media: { library: many, failPrepareFor: { uri: many[0].uri, times: 2 } } })
  await waitFor(() => expect(screen.getByText('How do you want to add clothes?')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Add several photos' }))
  await waitFor(() => expect(screen.getByText('1 of 20')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Tops' }))
  fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByText('Could not read this photo')).toBeOnTheScreen())
  fireEvent.press(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.getByText('2 of 20')).toBeOnTheScreen())
})
```

- [ ] **Step 2: Запустить тест**

Run: `npm run mobile:test -- intake-batch`
Expected: часть тестов уже PASS благодаря Task 8. Для каждого FAIL исправить реализацию в `IntakeReviewScreen.tsx` / `IntakeProvider.tsx` минимально, не меняя тесты. Известные места, где реализация Task 8 может разойтись с тестом:
  - После `router.back()` в `closeAll` при открытии из `/intake/choose` через `router.replace` стек пуст: `back()` ничего не делает, и экран остаётся на `IntakeReviewScreen` с `session === null`, то есть показывает «Nothing to add right now.». Это ожидаемое тестом поведение.
  - Ошибка `prepare` должна попадать в `setError` карточки и не ломать повтор: `getPrepared` удаляет упавший промис из кэша (уже сделано в Task 8).
  - Текст подтверждения: заголовок `Discard 1 remaining photo?`, сообщение содержит `2 saved items stay`.

- [ ] **Step 3: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: intake-batch (4) PASS, всего 76; typecheck чистый.

- [ ] **Step 4: Коммит**

```bash
git add apps/mobile
git commit -m "Приложение: пакетный импорт — тесты очереди, пропуска, закрытия с подтверждением и лимита 20 фото

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 11: Документация, проверка на симуляторе, полная проверка, пуш

**Files:**
- Modify: `apps/mobile/README.md` (раздел «Что уже работает», список сценариев проверки), `docs/superpowers/plans/2026-11-10-wardrobe-app-02-closet.md` не трогать

- [ ] **Step 1: README приложения**

В `apps/mobile/README.md` после раздела «Структура» добавить:

```markdown
## Что уже работает (план 2)

- Места хранения: Closet → иконка «Places» в шапке: создание, переименование, удаление с переносом вещей, текущее место.
- Добавление: кнопка «Add clothes» на Home и в Closet → способ: одно фото (камера или галерея), несколько вещей на одном снимке, до 20 фото очередью, без фото.
- Closet: сетка, поиск по названию/бренду/тегам, фильтры по месту и категории, полка снимков внутри места.
- Карточка вещи: редактирование, перенос («Move»), удаление с Undo 5 секунд.
- Фото: сжатие до 1600 px JPEG 0.8, приватный bucket `wardrobe`, подписанные URL на час.

## Ручная проверка перед закрытием плана

На симуляторе iOS (`npx expo run:ios`) с локальным Supabase:
1. Первый запуск: Home пустой, «Add clothes» открывает выбор способа.
2. Places: создать два места, переименовать, сделать текущим.
3. Снять фото вещи, сохранить: вещь в Closet с картинкой; перезапуск приложения показывает ту же картинку (подписанный URL обновляется).
4. Пакет из 3 фото: сохранить 2, одно пропустить, счётчик «N of 3».
5. Групповой снимок: полка в Closet при выборе места, «Add item from this photo».
6. Удалить вещь, нажать Undo; удалить снова и дождаться 5 секунд.
7. Удалить место с вещами, выбрать куда перенести.
8. Выключить сеть, попробовать сохранить: текст про офлайн, после включения сети «Retry» дозагружает фото к той же вещи (в Studio одна строка в `items`).
```

- [ ] **Step 2: Проверка на симуляторе**

```bash
supabase status | grep -E "API URL|Publishable"
```

Записать значения в `apps/mobile/.env` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; файл в gitignore). Затем:

Run: `cd apps/mobile && npx expo run:ios; cd ../..`
Expected: сборка проходит (Xcode 27.2), пройти 8 сценариев из README. В Supabase Studio (`http://127.0.0.1:54323`) проверить: строки в `locations`, `items`, `item_images`, `snapshots`, объекты в bucket `wardrobe` под папкой uid; после удаления вещи с Undo‑таймаутом строки и объекта нет. Результаты каждого сценария записать в отчёт задачи; расхождения исправить как отдельные коммиты с тестами.

- [ ] **Step 3: Полная проверка**

Run: `npm test && npm run typecheck && npm run db:test && npm run web:build`
Expected: mobile Jest 76, web Vitest 92, db 4, pgTAP 32, typecheck чистый, сборка лендинга успешна.

- [ ] **Step 4: Коммит и пуш ветки**

```bash
git add -A
git commit -m "Документация: что работает после плана 2 и сценарии ручной проверки

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
git push -u origin feat/closet
```
