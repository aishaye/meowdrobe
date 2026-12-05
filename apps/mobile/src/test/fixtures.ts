import type { Item, Location, Outfit, PickedImage, Snapshot } from '@/data/types'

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
    seasons: [],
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

export function makeOutfit(over: Partial<Outfit> = {}): Outfit {
  const id = over.id ?? next('outfit')
  return { id, name: `Outfit ${id}`, notes: null, itemIds: [], createdAt: '2026-11-11T10:00:00.000Z', updatedAt: '2026-11-11T10:00:00.000Z', ...over }
}
