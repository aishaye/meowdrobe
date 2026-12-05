import type { ItemSource } from '@meowdrobe/db'
import { isDuplicateError } from '@/data/repos/errors'
import type { Repos } from '@/data/repos/types'
import type { Item, PreparedImage } from '@/data/types'
import { describeError } from '@/lib/errors'
import { itemImagePath } from '@/lib/storage-paths'
import type { ValidItemForm } from '@/features/closet/ItemForm'

export interface SaveProgress {
  itemId: string | null
  created: boolean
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
export async function saveItem(repos: Repos, input: SaveItemInput, resume: SaveProgress = { itemId: null, created: false, uploaded: null }): Promise<Item> {
  const progress: SaveProgress = { ...resume }
  try {
    if (!progress.itemId) progress.itemId = repos.newId()
    const itemId = progress.itemId
    const fields = { name: input.form.name, category: input.form.category, primaryColor: input.form.primaryColor, locationId: input.form.locationId, brand: input.form.brand, notes: input.form.notes }
    if (progress.created) {
      // Повтор после ошибки: правки формы между сбоем и Retry тоже сохраняем.
      await repos.items.update(itemId, fields)
    } else {
      try {
        await repos.items.create({ ...fields, source: input.source, sourceSnapshotId: input.sourceSnapshotId }, itemId)
      } catch (e) {
        if (!isDuplicateError(e)) throw e
        await repos.items.update(itemId, fields)
      }
      progress.created = true
    }
    if (input.image) {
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
    }
    const item = await repos.items.get(itemId)
    if (!item) throw new Error('Item disappeared after saving')
    return item
  } catch (e) {
    throw new ItemSaveError(describeError(e), progress, e)
  }
}
