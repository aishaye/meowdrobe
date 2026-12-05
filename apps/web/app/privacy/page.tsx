import type { Metadata } from 'next'
import { LegalPage } from '@/components/sections/LegalPage'
import { PRIVACY } from '@/content/legal'

export const metadata: Metadata = { title: 'Privacy — Meowdrobe' }
export default function Page() { return <LegalPage doc={PRIVACY} /> }
