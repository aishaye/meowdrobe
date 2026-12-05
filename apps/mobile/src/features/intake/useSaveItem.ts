import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import { ItemSaveError, saveItem, type SaveItemInput, type SaveProgress } from './saveItem'

/** Мутация сохранения карточки с памятью о прогрессе: повтор продолжает с места ошибки. */
export function useSaveItem() {
  const repos = useRepos()
  const qc = useQueryClient()
  const progress = useRef<SaveProgress>({ itemId: null, created: false, uploaded: null })
  const mutation = useMutation({
    mutationFn: async (input: SaveItemInput) => {
      try {
        const item = await saveItem(repos, input, progress.current)
        progress.current = { itemId: null, created: false, uploaded: null }
        return item
      } catch (e) {
        if (e instanceof ItemSaveError) progress.current = e.progress
        throw e
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.items }),
  })
  const reset = () => {
    progress.current = { itemId: null, created: false, uploaded: null }
    mutation.reset()
  }
  /** Убирает от неудавшегося сохранения загруженный файл, затем строку вещи (best-effort) и сбрасывает прогресс. */
  const discardProgress = async () => {
    const { itemId: id, uploaded } = progress.current
    reset()
    // Сначала файл, потом строка; ошибки глотаем раздельно, чтобы сбой одного не мешал другому
    if (uploaded) await repos.storage.remove([uploaded.path]).catch(() => {})
    if (id) await repos.items.remove(id).catch(() => {})
  }
  return { ...mutation, resetProgress: reset, discardProgress, hasProgress: () => progress.current.itemId !== null }
}
