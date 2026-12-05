import type { LocationKind } from '@meowdrobe/db'
import type { SignedUrlLoader } from '../signed-url-loader'
import type { Item, ItemImage, ItemPatch, Location, NewItem, NewOutfit, NewSnapshot, Outfit, PickResult, PickedImage, PreparedImage, Profile, Snapshot } from '../types'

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
  /** Архивированные вещи владельца (окно Undo или незавершённое удаление). */
  listArchived(): Promise<Item[]>
  create(input: NewItem, id?: string): Promise<Item>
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
  /** id приходит от клиента; повтор с тем же id заменяет место, заметку и размеры (upsert), поэтому повтор после потерянного ответа безопасен. */
  create(input: NewSnapshot & { id: string }): Promise<Snapshot>
  remove(id: string): Promise<void>
}

export interface OutfitsRepo {
  list(): Promise<Outfit[]>
  get(id: string): Promise<Outfit | null>
  /**
   * `id` генерирует клиент (repos.newId()) один раз на сборку. Атомарно через RPC save_outfit: повтор с тем же id
   * (после сбоя или потерянного ответа) обновляет имя, заметку и состав, второй аутфит не создаётся.
   */
  create(input: NewOutfit, id: string): Promise<Outfit>
  /** Полная замена имени, заметки и состава — тем же атомарным RPC save_outfit. */
  update(id: string, input: NewOutfit): Promise<Outfit>
  remove(id: string): Promise<void>
}

export interface StorageRepo {
  upload(path: string, image: PreparedImage): Promise<void>
  /** Подписанные URL на 3600 с. Пути, для которых URL получить не удалось, в ответе отсутствуют. */
  signedUrls(paths: string[]): Promise<Record<string, string>>
  remove(paths: string[]): Promise<void>
  /** Все объекты под `{owner_id}/` (рекурсивно). Для удаления аккаунта. */
  listOwnerPaths(): Promise<string[]>
}

export interface ProfileRepo {
  get(): Promise<Profile>
  setCurrentLocation(locationId: string | null): Promise<void>
  updatePreferences(prefs: Record<string, unknown>): Promise<void>
  /** Ставит onboarding_completed_at = now(), если ещё не стоит. */
  markOnboardingComplete(): Promise<void>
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
  outfits: OutfitsRepo
  storage: StorageRepo
  signedUrls: SignedUrlLoader
  profile: ProfileRepo
  media: Media
}
