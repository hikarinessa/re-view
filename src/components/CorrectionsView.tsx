import { Fragment, useLayoutEffect, useRef, useState } from 'react'
import { segments } from '../critic/segment'
import type { ReviewDoc, Suggestion, SuggestionStatus } from '../types'

interface Props {
  doc: ReviewDoc
  selected: string | null
  onSelect: (id: string | null) => void
  onStatus: (id: string, status: SuggestionStatus) => void
  onNote: (id: string, note: string) => void
}

const KIND_LABEL: Record<Suggestion['type'], string> = {
  deletion: 'delete',
  addition: 'insert',
  substitution: 'replace',
  comment: 'comment',
}

function Anchor({
  s,
  text,
  selected,
  onSelect,
}: {
  s: Suggestion
  text: string
  selected: boolean
  onSelect: () => void
}) {
  const cls = `anno type-${s.type} status-${s.status} ${selected ? 'selected' : ''}`
  const props = { 'data-anchor': s.id, className: cls, onClick: onSelect }
  switch (s.type) {
    case 'deletion':
      return <del {...props}>{text}</del>
    case 'substitution':
      return (
        <span {...props}>
          <del>{text}</del>
          <ins>{s.payload}</ins>
        </span>
      )
    case 'addition':
      return <ins {...props}>{s.payload}</ins>
    case 'comment':
      return text ? (
        <mark {...props}>{text}</mark>
      ) : (
        <sup {...props} title="comment">
          ✦
        </sup>
      )
  }
}

function Card({
  s,
  source,
  selected,
  onSelect,
  onStatus,
  onNote,
  top,
}: {
  s: Suggestion
  source: string
  selected: boolean
  onSelect: () => void
  onStatus: (status: SuggestionStatus) => void
  onNote: (note: string) => void
  top: number
}) {
  const orig = source.slice(s.range.from, s.range.to)
  const isEdit = s.type !== 'comment'
  return (
    <div
      data-card={s.id}
      className={`card type-${s.type} status-${s.status} ${selected ? 'selected' : ''}`}
      style={{ top }}
      onClick={onSelect}
    >
      <div className="card-head">
        <span className="kind">{KIND_LABEL[s.type]}</span>
        <span className="author">@{s.author ?? 'llm'}</span>
      </div>
      <div className="card-body">
        {s.type === 'deletion' && <del>{orig}</del>}
        {s.type === 'substitution' && (
          <>
            <del>{orig}</del> <ins>{s.payload}</ins>
          </>
        )}
        {s.type === 'addition' && <ins>{s.payload}</ins>}
        {s.type === 'comment' && (s.payload || <em>highlight</em>)}
      </div>
      <div className="card-actions">
        {s.status === 'pending' && isEdit && (
          <>
            <button className="accept" onClick={(e) => (e.stopPropagation(), onStatus('accepted'))}>
              Accept
            </button>
            <button className="reject" onClick={(e) => (e.stopPropagation(), onStatus('rejected'))}>
              Reject
            </button>
          </>
        )}
        {s.status === 'pending' && !isEdit && (
          <button className="reject" onClick={(e) => (e.stopPropagation(), onStatus('rejected'))}>
            Dismiss
          </button>
        )}
        {s.status !== 'pending' && (
          <>
            <span className={`chip ${s.status}`}>
              {isEdit ? s.status : 'dismissed'}
            </span>
            <button className="undo" onClick={(e) => (e.stopPropagation(), onStatus('pending'))}>
              undo
            </button>
          </>
        )}
      </div>
      {s.status === 'rejected' && isEdit && (
        <textarea
          className="note"
          name={`note-${s.id}`}
          placeholder="Why? (travels back to the LLM)"
          value={s.note ?? ''}
          rows={2}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onNote(e.target.value)}
        />
      )}
    </div>
  )
}

export default function CorrectionsView({ doc, selected, onSelect, onStatus, onNote }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [tops, setTops] = useState<Record<string, number>>({})
  const [resizeTick, setResizeTick] = useState(0)

  const ordered = [...doc.suggestions].sort(
    (a, b) => a.range.from - b.range.from || a.range.to - b.range.to,
  )

  useLayoutEffect(() => {
    const onResize = () => setResizeTick((t) => t + 1)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Align each card with its anchor, pushing down to avoid overlap. The selected
  // card wins its exact anchor position; others yield around it.
  useLayoutEffect(() => {
    const c = containerRef.current
    if (!c) return
    const cTop = c.getBoundingClientRect().top
    const next: Record<string, number> = {}
    let prevBottom = 0
    for (const s of ordered) {
      const anchor = c.querySelector(`[data-anchor="${s.id}"]`)
      const card = c.querySelector(`[data-card="${s.id}"]`)
      if (!anchor || !card) continue
      const want = anchor.getBoundingClientRect().top - cTop
      const top = Math.max(want, prevBottom)
      next[s.id] = top
      prevBottom = top + card.getBoundingClientRect().height + 10
    }
    setTops((prev) => {
      const same =
        Object.keys(next).length === Object.keys(prev).length &&
        Object.entries(next).every(([k, v]) => prev[k] === v)
      return same ? prev : next
    })
  }, [doc, selected, resizeTick, ordered])

  return (
    <div className="corrections" ref={containerRef}>
      <div className="sheet">
        <pre className="prose">
          {segments(doc).map((seg, i) =>
            seg.suggestion ? (
              <Anchor
                key={seg.suggestion.id}
                s={seg.suggestion}
                text={seg.text}
                selected={selected === seg.suggestion.id}
                onSelect={() => onSelect(seg.suggestion!.id)}
              />
            ) : (
              <Fragment key={`t${i}`}>{seg.text}</Fragment>
            ),
          )}
        </pre>
      </div>
      <div className="margin">
        {ordered.map((s) => (
          <Card
            key={s.id}
            s={s}
            source={doc.source}
            selected={selected === s.id}
            onSelect={() => onSelect(s.id)}
            onStatus={(status) => onStatus(s.id, status)}
            onNote={(note) => onNote(s.id, note)}
            top={tops[s.id] ?? 0}
          />
        ))}
      </div>
    </div>
  )
}
