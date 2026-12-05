import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="not-found">
      <div>
        <div className="tag">404 / NOT FOUND</div>
        <h1 className="display">Nothing to wear here.</h1>
        <p><Link href="/" className="cta alt">← Back to the wardrobe</Link></p>
      </div>
    </main>
  )
}
