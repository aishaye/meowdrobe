export function Marquee({ items }: { items: readonly string[] }) {
  const line = `${items.map((t) => `${t}   /   `).join('')}`
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">{line}{line}</div>
    </div>
  )
}
