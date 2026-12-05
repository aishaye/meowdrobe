import type { Metadata } from 'next'
import { Instrument_Serif, Space_Grotesk, IBM_Plex_Mono } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

const display = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-display' })
const ui = Space_Grotesk({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-ui' })
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-mono' })

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'Meowdrobe — Private Beta',
  description: 'See it. Style it. Wear more of it. A visual closet and outfit shuffle from what you already own.',
  openGraph: {
    title: 'Meowdrobe — Private Beta',
    description: 'See it. Style it. Wear more of it.',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${ui.variable} ${mono.variable}`}>
      <body className="grain">
        {children}
        <Analytics />
      </body>
    </html>
  )
}
