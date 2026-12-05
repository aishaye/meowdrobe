import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect } from 'react'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import type { Item, ItemPatch } from '@/data/types'
import { describeError } from '@/lib/errors'
import { useToast } from '@/ui/Toast'

export const UNDO_MS = 5000

export function useInvalidateItems() {
  const qc = useQueryClient()
  return useCallback(
    async (id?: string) => {
      await qc.invalidateQueries({ queryKey: qk.items })
      if (id) await qc.invalidateQueries({ queryKey: qk.item(id) })
    },
    [qc],
  )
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
 * Undo вызывает restore. Порядок по таймеру: сначала файлы, затем строка: архивная строка с путями служит
 * надгробием, пока файлы не удалены. Если что-то упало, вещь остаётся архивной (её не видно),
 * а при следующем запуске её дочистит usePurgeArchived; пользователь видит тост с ошибкой.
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
      opts.onArchived?.()
      void invalidate(item.id)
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
          storage
            .remove(item.images.map((i) => i.storagePath))
            .then(() => items.remove(item.id))
            .then(() => invalidate(item.id))
            .catch((e) => toast.show({ message: describeError(e) }))
        },
      })
    },
    [items, storage, invalidate, toast],
  )
}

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
        // Пока файлы не удалены, архивная строка с путями остаётся надгробием.
        try {
          await storage.remove(item.images.map((i) => i.storagePath))
        } catch {
          continue
        }
        await items.remove(item.id).catch(() => {})
      }
      if (stale.length > 0) await invalidate()
    })().catch(() => {})
    return () => {
      cancelled = true
    }
  }, [items, storage, invalidate])
}
