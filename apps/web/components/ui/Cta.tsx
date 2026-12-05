import Link from 'next/link'
import type { ReactNode } from 'react'

type Props = { href?: string; onClick?: () => void; variant?: 'solid' | 'ghost'; children: ReactNode; className?: string; type?: 'button' | 'submit'; disabled?: boolean }

export function Cta({ href, onClick, variant = 'solid', children, className = '', type = 'button', disabled }: Props) {
  const cls = `cta${variant === 'ghost' ? ' alt' : ''}${className ? ` ${className}` : ''}`
  if (href) return <Link href={href} className={cls}>{children}</Link>
  return <button type={type} onClick={onClick} disabled={disabled} className={cls}>{children}</button>
}
