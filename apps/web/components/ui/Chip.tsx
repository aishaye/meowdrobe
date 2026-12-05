'use client'
import type { ButtonHTMLAttributes } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }

export function Chip({ active, className = '', children, ...rest }: Props) {
  return (
    <button
      type="button"
      aria-pressed={active === undefined ? undefined : active}
      className={`chip${active ? ' active' : ''}${className ? ` ${className}` : ''}`}
      {...rest}
    >
      {children}
    </button>
  )
}
