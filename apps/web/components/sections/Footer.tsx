import Link from 'next/link'
import { SITE } from '@/content/site'

export function Footer() {
  return (
    <footer>
      <span>{SITE.name} © {SITE.year}</span>
      <span><a href={`mailto:${SITE.contact}`}>Contact</a></span>
      <span><Link href="/privacy">Privacy</Link> / <Link href="/terms">Terms</Link></span>
    </footer>
  )
}
