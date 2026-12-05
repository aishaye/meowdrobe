import { availabilitySchema, categorySchema, itemSourceSchema, locationKindSchema, type Tables } from '@meowdrobe/db'
import type { Item, ItemImage, Location, Outfit, Profile, Snapshot } from '../types'

export type LocationRow = Tables<'locations'>
export type ItemImageRow = Tables<'item_images'>
export type ItemRow = Tables<'items'> & { item_images: ItemImageRow[] }
export type SnapshotRow = Tables<'snapshots'>
export type OutfitItemRow = Tables<'outfit_items'>
export type OutfitRow = Tables<'outfits'> & { outfit_items: OutfitItemRow[] }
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
    seasons: row.seasons ?? [],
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
