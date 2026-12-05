import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, TablesUpdate } from '@meowdrobe/db'
import * as Crypto from 'expo-crypto'
import type { Item, ItemPatch, NewItem, NewSnapshot } from '../types'
import { createSignedUrlLoader } from '../signed-url-loader'
import { rowToItem, rowToLocation, rowToProfile, rowToSnapshot, rowToImage, rowToOutfit, type ItemRow, type OutfitRow } from './mappers'
import type { ItemsRepo, LocationsRepo, Media, OutfitsRepo, ProfileRepo, Repos, SnapshotsRepo, StorageRepo } from './types'

const BUCKET = 'wardrobe'
const SIGNED_URL_TTL_SECONDS = 3600
const ITEM_SELECT = '*, item_images(*)'
const OUTFIT_SELECT = '*, outfit_items(*)'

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
    async create(input: NewItem, id?: string) {
      const { data, error } = await client
        .from('items')
        .insert({
          ...(id ? { id } : {}),
          name: input.name,
          category: input.category,
          primary_color: input.primaryColor,
          location_id: input.locationId,
          brand: input.brand,
          notes: input.notes,
          source: input.source,
          source_snapshot_id: input.sourceSnapshotId,
          ...(input.subcategory !== undefined ? { subcategory: input.subcategory } : {}),
          ...(input.tags ? { tags: input.tags } : {}),
          ...(input.seasons ? { seasons: input.seasons } : {}),
        })
        .select(ITEM_SELECT)
        .single()
      if (error) fail(error)
      return rowToItem(data as ItemRow)
    },
    async listArchived() {
      const { data, error } = await client.from('items').select(ITEM_SELECT).not('archived_at', 'is', null)
      if (error) fail(error)
      return (data as ItemRow[]).map(rowToItem)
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
        .upsert({ id: input.id, location_id: input.locationId, storage_path: input.storagePath, width: input.width, height: input.height, note: input.note }, { onConflict: 'id' })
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

  async function getOutfit(id: string) {
    const { data, error } = await client.from('outfits').select(OUTFIT_SELECT).eq('id', id).maybeSingle()
    if (error) fail(error)
    return data ? rowToOutfit(data as OutfitRow) : null
  }
  const outfits: OutfitsRepo = {
    async list() {
      const { data, error } = await client.from('outfits').select(OUTFIT_SELECT).order('created_at', { ascending: false })
      if (error) fail(error)
      return (data as OutfitRow[]).map(rowToOutfit)
    },
    get: getOutfit,
    // Одним вызовом RPC save_outfit: upsert строки и полная замена состава атомарны. Id от клиента:
    // повтор после потерянного ответа обновляет ту же строку. Ошибки Postgres бросаются как есть.
    async create(input, id) {
      const { error } = await client.rpc('save_outfit', { p_id: id, p_name: input.name, p_notes: input.notes ?? undefined, p_item_ids: input.itemIds })
      if (error) fail(error)
      const created = await getOutfit(id)
      if (!created) throw new Error('Outfit disappeared after saving')
      return created
    },
    async update(id, input) {
      const { error } = await client.rpc('save_outfit', { p_id: id, p_name: input.name, p_notes: input.notes ?? undefined, p_item_ids: input.itemIds })
      if (error) fail(error)
      const updated = await getOutfit(id)
      if (!updated) throw new Error('Outfit disappeared after saving')
      return updated
    },
    async remove(id) {
      const { error } = await client.from('outfits').delete().eq('id', id)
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
    async updatePreferences(prefs) {
      const { data: row, error: readError } = await client.from('profiles').select('preferences').eq('id', ownerId).single()
      if (readError) fail(readError)
      const current = row.preferences && typeof row.preferences === 'object' && !Array.isArray(row.preferences) ? row.preferences : {}
      const { error } = await client.from('profiles').update({ preferences: { ...current, ...prefs } as TablesUpdate<'profiles'>['preferences'] }).eq('id', ownerId)
      if (error) fail(error)
    },
    async markOnboardingComplete() {
      const { error } = await client.from('profiles').update({ onboarding_completed_at: new Date().toISOString() }).eq('id', ownerId).is('onboarding_completed_at', null)
      if (error) fail(error)
    },
  }

  const signedUrls = createSignedUrlLoader(storage)

  return { ownerId, newId: () => Crypto.randomUUID(), locations, items, snapshots, outfits, storage, signedUrls, profile, media }
}
