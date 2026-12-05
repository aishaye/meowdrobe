import Link from 'next/link'
import type { LegalDoc } from '@/content/legal'
import { Footer } from '@/components/sections/Footer'

export function LegalPage({ doc }: { doc: LegalDoc }) {
  return (
    <>
      <main className="legal">
        <Link href="/" className="back">← Meowdrobe</Link>
        {/* DRAFT: remove this banner after legal review */}
        <div className="draft">Draft — review before launch</div>
        <h1>{doc.title}</h1>
        <p className="updated">Updated {doc.updated}</p>
        <p className="intro">{doc.intro}</p>
        {doc.sections.map((s) => (
          <section key={s.heading}>
            <h2>{s.heading}</h2>
            {s.body.map((p, i) => <p key={i}>{p}</p>)}
          </section>
        ))}
      </main>
      <Footer />
    </>
  )
}
