type Props = { tag: string; title: string; mini?: string; id: string; className: string; miniClassName: string }

export function SectionHead({ tag, title, mini, id, className, miniClassName }: Props) {
  return (
    <div className={className}>
      <div>
        <div className="tag">{tag}</div>
        <h2 id={id} className="display">{title}</h2>
      </div>
      {mini && <div className={miniClassName}>{mini}</div>}
    </div>
  )
}
