import type { LocationKind } from '@meowdrobe/db'
import { fitWithin } from '@/lib/image-size'
import type { Item, ItemImage, ItemPatch, Location, NewItem, NewOutfit, NewSnapshot, Outfit, PickResult, PickedImage, PreparedImage, Profile, Snapshot } from '../types'
import { createSignedUrlLoader } from '../signed-url-loader'
import { DbError, StorageDuplicateError, isDuplicateError } from './errors'
import type { ItemsRepo, LocationsRepo, Media, OutfitsRepo, ProfileRepo, Repos, SnapshotsRepo, StorageRepo } from './types'

const LOCATION_DUPLICATE_MESSAGE = 'duplicate key value violates unique constraint "locations_owner_id_name_key"'

export interface MemorySeed {
  locations?: Location[]
  items?: Item[]
  snapshots?: Snapshot[]
  outfits?: Outfit[]
  profile?: Partial<Profile>
}

export type MediaScript = PickedImage[] | 'denied'

export interface MemoryMediaOptions {
  /** Результаты по порядку вызовов takePhoto; когда очередь пуста, вызов возвращает cancelled. */
  camera?: MediaScript
  /** Результат pickImages: все картинки сразу (обрезаются до max). Функция — для тестов, где выбор должен «висеть» до resolve. */
  library?: MediaScript | (() => Promise<PickResult>)
  /** Если задано, prepare для картинки с этим uri бросает ошибку `times` раз, затем работает. */
  failPrepareFor?: { uri: string; times: number; message?: string }
}

export interface MemoryRepos extends Repos {
  /** Снимок состояния для assert'ов в тестах. */
  state: { locations: Location[]; items: Item[]; snapshots: Snapshot[]; outfits: Outfit[]; objects: Map<string, PreparedImage>; profile: Profile }
  /** Если задано, следующий вызов метода бросает ошибку (один раз). */
  failNext: (method: 'storage.upload' | 'items.create' | 'items.remove' | 'locations.create' | 'snapshots.create' | 'storage.remove' | 'outfits.save', message?: string) => void
}

export { DbError, StorageDuplicateError, isDuplicateError }

const nowIso = () => new Date().toISOString()

export function createMemoryRepos(opts: { ownerId: string; seed?: MemorySeed; media?: MemoryMediaOptions }): MemoryRepos {
  const ownerId = opts.ownerId
  const state: MemoryRepos['state'] = {
    locations: [...(opts.seed?.locations ?? [])],
    items: (opts.seed?.items ?? []).map((i) => ({ ...i, images: [...i.images] })),
    snapshots: [...(opts.seed?.snapshots ?? [])],
    outfits: (opts.seed?.outfits ?? []).map((o) => ({ ...o, itemIds: [...o.itemIds] })),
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
      if (state.locations.some((l) => l.name.toLowerCase() === clean.toLowerCase())) throw new DbError('23505', LOCATION_DUPLICATE_MESSAGE)
      const loc: Location = { id: newId(), name: clean, kind: kind as LocationKind, sortOrder: state.locations.length, createdAt: nowIso() }
      state.locations.push(loc)
      return loc
    },
    async rename(id, name) {
      const clean = name.trim()
      if (state.locations.some((l) => l.id !== id && l.name.toLowerCase() === clean.toLowerCase())) throw new DbError('23505', LOCATION_DUPLICATE_MESSAGE)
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
    async create(input: NewItem, id?: string) {
      maybeFail('items.create')
      const itemId = id ?? newId()
      if (state.items.some((i) => i.id === itemId)) throw new DbError('23505', 'duplicate key value violates unique constraint "items_pkey"')
      const ts = nowIso()
      const item: Item = {
        id: itemId,
        locationId: input.locationId,
        name: input.name,
        category: input.category,
        subcategory: input.subcategory ?? null,
        primaryColor: input.primaryColor,
        brand: input.brand,
        notes: input.notes,
        tags: input.tags ? [...input.tags] : [],
        seasons: input.seasons ? [...input.seasons] : [],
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
    async listArchived() {
      return state.items.filter((i) => i.archivedAt).map((i) => ({ ...i, images: [...i.images] }))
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
      for (const o of state.outfits) o.itemIds = o.itemIds.filter((x) => x !== id)
    },
    async addImage(itemId, image) {
      const item = state.items.find((x) => x.id === itemId)
      if (!item) throw new DbError('PGRST116', 'not found')
      if (item.images.some((i) => i.id === image.id)) throw new DbError('23505', 'duplicate key value violates unique constraint "item_images_pkey"')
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
      maybeFail('snapshots.create')
      const existing = state.snapshots.find((s) => s.id === input.id)
      if (existing) {
        // upsert по id: createdAt сохраняется
        Object.assign(existing, { locationId: input.locationId, note: input.note, width: input.width, height: input.height, storagePath: input.storagePath })
        return { ...existing }
      }
      const snap: Snapshot = { ...input, createdAt: nowIso() }
      state.snapshots.push(snap)
      return snap
    },
    async remove(id) {
      state.snapshots = state.snapshots.filter((s) => s.id !== id)
      for (const item of state.items) if (item.sourceSnapshotId === id) item.sourceSnapshotId = null
    },
  }

  function assertOwnItems(ids: string[]) {
    for (const id of ids) if (!state.items.some((i) => i.id === id)) throw new DbError('42501', 'item does not belong to you')
  }

  const outfits: OutfitsRepo = {
    async list() {
      // reverse() перед стабильной сортировкой: при равных createdAt позже созданный идёт первым.
      return [...state.outfits].reverse().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((o) => ({ ...o, itemIds: [...o.itemIds] }))
    },
    async get(id) {
      const o = state.outfits.find((x) => x.id === id)
      return o ? { ...o, itemIds: [...o.itemIds] } : null
    },
    async create(input: NewOutfit, id: string) {
      // Как в RPC save_outfit: либо всё, либо ничего. Проверки до любой записи; повтор с тем же id обновляет строку.
      maybeFail('outfits.save')
      assertOwnItems(input.itemIds)
      const ts = nowIso()
      let outfit = state.outfits.find((x) => x.id === id)
      if (outfit) Object.assign(outfit, { name: input.name, notes: input.notes, itemIds: [...input.itemIds], updatedAt: ts })
      else {
        outfit = { id, name: input.name, notes: input.notes, itemIds: [...input.itemIds], createdAt: ts, updatedAt: ts }
        state.outfits.push(outfit)
      }
      return { ...outfit, itemIds: [...outfit.itemIds] }
    },
    async update(id, input: NewOutfit) {
      // Как RPC save_outfit: либо всё, либо ничего; несуществующий id создаёт аутфит заново.
      maybeFail('outfits.save')
      assertOwnItems(input.itemIds)
      const ts = nowIso()
      let o = state.outfits.find((x) => x.id === id)
      if (o) Object.assign(o, { name: input.name, notes: input.notes, itemIds: [...input.itemIds], updatedAt: ts })
      else {
        o = { id, name: input.name, notes: input.notes, itemIds: [...input.itemIds], createdAt: ts, updatedAt: ts }
        state.outfits.push(o)
      }
      return { ...o, itemIds: [...o.itemIds] }
    },
    async remove(id) {
      state.outfits = state.outfits.filter((x) => x.id !== id)
    },
  }

  const storage: StorageRepo = {
    async upload(path, image) {
      maybeFail('storage.upload')
      if (state.objects.has(path)) throw new StorageDuplicateError()
      state.objects.set(path, image)
    },
    async signedUrls(paths) {
      const out: Record<string, string> = {}
      for (const p of paths) if (state.objects.has(p)) out[p] = `memory://${p}?token=signed`
      return out
    },
    async remove(paths) {
      maybeFail('storage.remove')
      for (const p of paths) state.objects.delete(p)
    },
    async listOwnerPaths() {
      return [...state.objects.keys()].filter((p) => p.startsWith(`${ownerId}/`))
    },
  }

  const profile: ProfileRepo = {
    async get() {
      return { ...state.profile }
    },
    async setCurrentLocation(locationId) {
      state.profile.currentLocationId = locationId
    },
    async updatePreferences(prefs) {
      state.profile.preferences = { ...state.profile.preferences, ...prefs }
    },
    async markOnboardingComplete() {
      if (!state.profile.onboardingCompletedAt) state.profile.onboardingCompletedAt = nowIso()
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
      if (typeof lib === 'function') return lib()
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

  const signedUrls = createSignedUrlLoader(storage)

  return { ownerId, newId, locations, items, snapshots, outfits, storage, signedUrls, profile, media, state, failNext }
}
