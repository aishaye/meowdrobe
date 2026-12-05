import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Linking } from 'react-native'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import type { PickResult } from '@/data/types'
import { describeError } from '@/lib/errors'
import { useToast } from '@/ui/Toast'
import { useIntake, type IntakeMode } from './IntakeProvider'

export const BATCH_LIMIT = 20

export interface StartIntakeOptions {
  /** Вызывается после удачного выбора фото и до открытия проверки: онбординг снимает здесь свой гейт. */
  beforeOpen?: () => Promise<void>
  /** `replace` заменяет текущий лист (chooser → review); `push` кладёт проверку поверх текущего экрана. */
  open?: 'replace' | 'push'
}

/** Единая точка старта добавления: выбор способа (chooser) и шаг онбординга «first clothes» используют её. */
export function useStartIntake(opts: StartIntakeOptions = {}) {
  const router = useRouter()
  const toast = useToast()
  const qc = useQueryClient()
  const { media, profile } = useRepos()
  const intake = useIntake()
  const [busy, setBusy] = useState<string | null>(null)

  const currentLocationId = () => qc.fetchQuery({ queryKey: qk.profile, queryFn: () => profile.get(), staleTime: 0 }).then((p) => p.currentLocationId).catch(() => null)
  const denied = (what: 'Camera' | 'Photo library') => toast.show({ message: `${what} access is off. Turn it on in Settings.`, action: { label: 'Settings', onPress: () => void Linking.openSettings() }, durationMs: 6000 })

  const openReview = async () => {
    await opts.beforeOpen?.()
    if (opts.open === 'push') router.push('/intake/review')
    else router.replace('/intake/review')
  }

  const run = async (key: string, pick: () => Promise<PickResult>, mode: IntakeMode, what: 'Camera' | 'Photo library') => {
    if (busy) return
    setBusy(key)
    try {
      const res = await pick()
      if (res.status === 'denied') return denied(what)
      if (res.status === 'cancelled') return
      intake.start({ mode, images: res.images, source: mode === 'batch' ? 'batch' : what === 'Camera' ? 'photo' : 'gallery', sourceSnapshotId: null, defaultLocationId: await currentLocationId() })
      await openReview()
    } catch (e) {
      toast.show({ message: describeError(e) })
    } finally {
      setBusy(null)
    }
  }

  return {
    busy,
    takePhoto: () => run('camera', () => media.takePhoto(), 'single', 'Camera'),
    pickOne: () => run('gallery', () => media.pickImages(1), 'single', 'Photo library'),
    snapshot: () => run('snapshot', () => media.takePhoto(), 'snapshot', 'Camera'),
    batch: () => run('batch', () => media.pickImages(BATCH_LIMIT), 'batch', 'Photo library'),
    manual: async () => {
      if (busy) return
      setBusy('manual')
      try {
        intake.start({ mode: 'single', images: [], source: 'manual', sourceSnapshotId: null, defaultLocationId: await currentLocationId() })
        await openReview()
      } finally {
        setBusy(null)
      }
    },
  }
}
