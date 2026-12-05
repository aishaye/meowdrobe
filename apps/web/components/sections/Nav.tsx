'use client'
import { useEffect, useRef, useState } from 'react'
import { NAV_LINKS, SITE } from '@/content/site'

export function Nav() {
  const [open, setOpen] = useState(false)
  const burgerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const burger = burgerRef.current
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); return }
      if (e.key !== 'Tab') return
      const menu = document.getElementById('mobileMenu')
      const items = menu?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
      if (!menu || !items || items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      const inside = active instanceof Node && menu.contains(active)
      if (e.shiftKey && (active === first || !inside)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && (active === last || !inside)) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 769px)') : null
    const onBreakpoint = (e: { matches: boolean }) => { if (e.matches) setOpen(false) }
    mq?.addEventListener('change', onBreakpoint)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKey)
      mq?.removeEventListener('change', onBreakpoint)
      burger?.focus()
    }
  }, [open])

  return (
    <>
      <nav className="nav" aria-label="Primary">
        <a className="brand" href="#top">{SITE.name}</a>
        <div className="navlinks">
          {NAV_LINKS.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
          <a className="join" href="#stylequiz">GET ACCESS ↗</a>
        </div>
        <button
          ref={burgerRef}
          type="button"
          className="hamburger"
          aria-label="Open navigation"
          aria-expanded={open}
          aria-controls="mobileMenu"
          onClick={() => setOpen(true)}
        >
          <span /><span /><span />
        </button>
      </nav>

      {open && (
        <div id="mobileMenu" role="dialog" aria-modal="true" aria-label="Navigation" className="mobile-menu">
          <div className="mobile-menu-top">
            <div className="brand">{SITE.name}</div>
            <button type="button" aria-label="Close navigation" className="mobile-close" onClick={() => setOpen(false)} autoFocus>×</button>
          </div>
          <div className="mobile-menu-links">
            {NAV_LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)}>{l.drawerLabel ?? l.label}</a>
            ))}
            <a href="#stylequiz" onClick={() => setOpen(false)}>Private Beta ↗</a>
          </div>
          <div className="mobile-menu-foot">{SITE.name} / PRIVATE BETA</div>
        </div>
      )}
    </>
  )
}
