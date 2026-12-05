import Image from 'next/image'
import { stickerSrc, type StickerAlias } from '@/content/stickers'

type Props = { name: StickerAlias; size?: number; className?: string; priority?: boolean; alt?: string }

export function Sticker({ name, size = 120, className, priority, alt = '' }: Props) {
  const s = stickerSrc(name)
  const ratio = s.height / s.width
  const width = ratio > 1 ? Math.round(size / ratio) : size
  const height = ratio > 1 ? size : Math.round(size * ratio)
  return <Image src={s.src} width={width} height={height} alt={alt} className={className} priority={priority} draggable={false} />
}
