import type { Metadata } from 'next'
import { LegalPage } from '@/components/sections/LegalPage'
import { TERMS } from '@/content/legal'

export const metadata: Metadata = { title: 'Terms — Meowdrobe' }
export default function Page() { return <LegalPage doc={TERMS} /> }
