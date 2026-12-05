import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useRepos } from '@/data/DataProvider'
import { describeError } from '@/lib/errors'
import { useToast } from '@/ui/Toast'
import { confirm } from '@/ui/confirm'
import { useAuthRepo } from './AuthRepoProvider'

/**
 * Удаление всех данных: два подтверждения → объекты Storage → RPC delete_my_account → выход.
 * Порядок важен: после RPC строки с путями исчезают, а файлы без строк никто бы не нашёл.
 * Повтор после обрыва безопасен: listOwnerPaths вернёт только оставшееся.
 */
export function useDeleteAccount() {
  const { storage } = useRepos()
  const auth = useAuthRepo()
  const toast = useToast()
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)

  const run = async () => {
    if (busy) return
    setBusy(true)
    try {
      const first = await confirm({ title: 'Delete all your data?', message: 'Every item, photo, place and outfit will be deleted. There is no undo.', confirmLabel: 'Continue', destructive: true })
      if (!first) return
      const second = await confirm({ title: 'This cannot be undone', message: 'Delete everything and sign out?', confirmLabel: 'Delete everything', destructive: true })
      if (!second) return
      const paths = await storage.listOwnerPaths()
      if (paths.length > 0) await storage.remove(paths)
      await auth.deleteAccount()
      qc.clear()
      toast.show({ message: 'Your data is deleted' })
    } catch (e) {
      toast.show({ message: describeError(e) })
    } finally {
      setBusy(false)
    }
  }

  return { run, busy }
}
