import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { useRepos } from '@/data/DataProvider'
import { isDuplicateError } from '@/data/repos/errors'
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
  // id и факт загрузки живут между попытками: повтор после потерянного ответа не плодит дубли.
  const attempt = useRef<{ image: PreparedImage | null; id: string | null; uploaded: boolean }>({ image: null, id: null, uploaded: false })
  const mutation = useMutation({
    mutationFn: async (input: { locationId: string; note: string | null; image: PreparedImage }): Promise<Snapshot> => {
      // Попытка привязана к объекту фото: IntakeProvider отдаёт один и тот же PreparedImage на одно выбранное фото,
      // другое фото = новая попытка; место и заметка могут меняться между Retry.
      if (input.image !== attempt.current.image) attempt.current = { image: input.image, id: null, uploaded: false }
      if (!attempt.current.id) attempt.current.id = repos.newId()
      const id = attempt.current.id
      const path = snapshotPath(repos.ownerId, id)
      if (!attempt.current.uploaded) {
        try {
          await repos.storage.upload(path, input.image)
        } catch (e) {
          if (!isDuplicateError(e)) throw e
        }
        attempt.current.uploaded = true
      }
      // create — upsert по id: повтор после потерянного ответа обновляет ту же строку (в т.ч. новую заметку).
      return await repos.snapshots.create({ id, locationId: input.locationId, storagePath: path, width: input.image.width, height: input.image.height, note: input.note })
    },
    onSuccess: () => {
      attempt.current = { image: null, id: null, uploaded: false }
      return qc.invalidateQueries({ queryKey: qk.snapshots })
    },
  })
  const reset = () => {
    attempt.current = { image: null, id: null, uploaded: false }
    mutation.reset()
  }
  return { ...mutation, reset }
}

export function useRemoveSnapshot() {
  const repos = useRepos()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (snapshot: Snapshot) => {
      await repos.snapshots.remove(snapshot.id)
      await repos.storage.remove([snapshot.storagePath])
    },
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: qk.snapshots }), qc.invalidateQueries({ queryKey: qk.items })]),
  })
}
