import Image from 'next/image'
import { Sticker } from '@/components/ui/Sticker'
import type { Visual } from '@/content/types'

const SIZES = { sm: 56, md: 96, lg: 160 } as const

type Props = { visual: Visual; size?: keyof typeof SIZES; className?: string; priority?: boolean }

/**
 * Слот для фото. Пока у Visual нет `image`, рисует бумажную заглушку в стиле V15:
 * точечная бумага, штриховая рамка и серебряный (grayscale) стикер бренда по центру.
 */
export function Placeholder({ visual, size = 'md', className = '', priority }: Props) {
  if (visual.image) {
    return (
      <div className={`ph-image ${className}`}>
        <Image src={visual.image} alt={visual.label} fill sizes="(max-width: 768px) 50vw, 25vw" priority={priority} />
      </div>
    )
  }
  return (
    <div className={`ph ${className}`} data-placeholder={visual.id} aria-hidden="true">
      <div className="ph-frame">
        <Sticker name={visual.sticker} size={SIZES[size]} priority={priority} />
      </div>
    </div>
  )
}
