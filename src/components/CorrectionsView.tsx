import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { absorbedIds, attachedRationales } from '../critic/pair'
import { segments } from '../critic/segment'
import type { ReviewDoc, Suggestion, SuggestionStatus } from '../types'

interface Props {
  doc: ReviewDoc
  selected: string | null
  onSelect: (id: string | null) => void
  onStatus: (id: string, status: SuggestionStatus) => void
  onNote: (id: string, note: string) => void
  onReply: (id: string, reply: string) => void
  onCreate: (s: Omit<Suggestion, 'id'>) => void
}

interface Menu {
  from: number
  to: number
  x: number
  y: number
  mode: 'menu' | 'comment' | 'replace' | 'insert'
  text: string
}

const KIND_LABEL: Record<Suggestion['type'], string> = {
  deletion: 'delete',
  addition: 'insert',
  substitution: 'replace',
  comment: 'comment',
}

/* Source text carries data-from (absolute offset of its first character); text that
 * exists only as suggestion payload carries data-ins-at (the offset it maps to). */
function Anchor({
  s,
  text,
  start,
  selected,
  onSelect,
}: {
  s: Suggestion
  text: string
  start: number
  selected: boolean
  onSelect: () => void
}) {
  const cls = `anno type-${s.type} status-${s.status} ${selected ? 'selected' : ''}`
  const props = { 'data-anchor': s.id, className: cls, onClick: onSelect }
  switch (s.type) {
    case 'deletion':
      return (
        <del {...props} data-from={start}>
          {text}
        </del>
      )
    case 'substitution':
      return (
        <span {...props}>
          <del data-from={start}>{text}</del>
          <ins data-ins-at={s.range.to}>{s.payload}</ins>
        </span>
      )
    case 'addition':
      return (
        <ins {...props} data-ins-at={s.range.from}>
          {s.payload}
        </ins>
      )
    case 'comment':
      return text ? (
        <mark {...props} data-from={start}>
          {text}
        </mark>
      ) : (
        <sup {...props} data-ins-at={s.range.from} title="comment">
          ✦
        </sup>
      )
  }
}

function Rationale({ c, onReply }: { c: Suggestion; onReply: (reply: string) => void }) {
  const [replying, setReplying] = useState(false)
  return (
    <div className="rationale" onClick={(e) => e.stopPropagation()}>
      <span className="rationale-text">
        @{c.author ?? 'llm'}: {c.payload}
      </span>
      {!replying && !c.reply && (
        <span className="rationale-actions">
          <button className="undo" onClick={() => onReply('agree')}>
            Agree
          </button>
          <button className="undo" onClick={() => setReplying(true)}>
            Reply
          </button>
        </span>
      )}
      {(replying || c.reply) && (
        <textarea
          className="note"
          name={`reply-${c.id}`}
          placeholder="Reply (travels back to the LLM)"
          value={c.reply ?? ''}
          rows={2}
          autoFocus={replying}
          onChange={(e) => onReply(e.target.value)}
        />
      )}
    </div>
  )
}

function Card({
  s,
  source,
  rationales,
  selected,
  onSelect,
  onStatus,
  onNote,
  onReplyTo,
}: {
  s: Suggestion
  source: string
  rationales: Suggestion[]
  selected: boolean
  onSelect: () => void
  onStatus: (status: SuggestionStatus) => void
  onNote: (note: string) => void
  onReplyTo: (id: string, reply: string) => void
}) {
  const [replying, setReplying] = useState(false)
  const orig = source.slice(s.range.from, s.range.to)
  const isEdit = s.type !== 'comment'
  return (
    <div
      data-card={s.id}
      className={`card type-${s.type} status-${s.status} ${selected ? 'selected' : ''}`}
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
          <>
            {!replying && !s.reply && (
              <button
                className="accept"
                onClick={(e) => (e.stopPropagation(), onReplyTo(s.id, 'agree'))}
              >
                Agree
              </button>
            )}
            <button className="reject" onClick={(e) => (e.stopPropagation(), onStatus('rejected'))}>
              Dismiss
            </button>
            {!replying && !s.reply && (
              <button className="undo" onClick={(e) => (e.stopPropagation(), setReplying(true))}>
                Reply
              </button>
            )}
          </>
        )}
        {s.status !== 'pending' && (
          <>
            <span className={`chip ${s.status}`}>{isEdit ? s.status : 'dismissed'}</span>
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
      {s.type === 'comment' && s.status === 'pending' && (replying || s.reply) && (
        <textarea
          className="note"
          name={`reply-${s.id}`}
          placeholder="Reply (travels back to the LLM)"
          value={s.reply ?? ''}
          rows={2}
          autoFocus={replying}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onReplyTo(s.id, e.target.value)}
        />
      )}
      {rationales.map((c) => (
        <Rationale key={c.id} c={c} onReply={(reply) => onReplyTo(c.id, reply)} />
      ))}
    </div>
  )
}

export default function CorrectionsView({
  doc,
  selected,
  onSelect,
  onStatus,
  onNote,
  onReply,
  onCreate,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const [menu, setMenu] = useState<Menu | null>(null)
  const [hideDecided, setHideDecided] = useState(false)

  const rationales = attachedRationales(doc)
  const absorbed = absorbedIds(rationales)

  const all = doc.suggestions
    .filter((s) => !absorbed.has(s.id))
    .sort((a, b) => a.range.from - b.range.from || a.range.to - b.range.to)
  const decidedCount = all.filter((s) => s.status !== 'pending').length
  // The selected card stays visible even when decided, so undo is always reachable.
  const ordered = hideDecided
    ? all.filter((s) => s.status === 'pending' || s.id === selected)
    : all

  // Keep the selected card visible in the sidebar, whatever triggered the selection.
  useLayoutEffect(() => {
    if (!selected) return
    containerRef.current
      ?.querySelector(`[data-card="${selected}"]`)
      ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [selected])

  const selectFromCard = (id: string) => {
    if (id !== selected) {
      containerRef.current
        ?.querySelector(`[data-anchor="${id}"]`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
    onSelect(id)
  }

  // Keyboard review: j/k walk suggestions, a/x/u decide, Escape deselects.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.isContentEditable)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape') {
        onSelect(null)
        setMenu(null)
        return
      }
      if (!['j', 'k', 'a', 'x', 'u'].includes(e.key)) return
      e.preventDefault()
      const idx = ordered.findIndex((s) => s.id === selected)
      if (e.key === 'j' || e.key === 'k') {
        const next =
          idx === -1
            ? e.key === 'j'
              ? 0
              : ordered.length - 1
            : e.key === 'j'
              ? Math.min(idx + 1, ordered.length - 1)
              : Math.max(idx - 1, 0)
        const target = ordered[next]
        if (target && target.id !== selected) selectFromCard(target.id)
        return
      }
      const cur = idx >= 0 ? ordered[idx] : null
      if (!cur) return
      if (e.key === 'u') onStatus(cur.id, 'pending')
      else if (e.key === 'a' && cur.type !== 'comment') onStatus(cur.id, 'accepted')
      else if (e.key === 'x') onStatus(cur.id, 'rejected')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  /** Map a DOM selection endpoint to a source offset via data-from / data-ins-at. */
  const offsetOf = (node: Node, off: number): number | null => {
    let el: Element | null =
      node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as Element)
    while (el && el !== sheetRef.current) {
      const insAt = el.getAttribute('data-ins-at')
      if (insAt !== null) return Number(insAt)
      const fromAttr = el.getAttribute('data-from')
      if (fromAttr !== null) {
        const base = Number(fromAttr)
        let sum = 0
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        let t: Node | null
        while ((t = walker.nextNode())) {
          if (t === node) return base + sum + off
          sum += t.textContent?.length ?? 0
        }
        return base + sum
      }
      el = el.parentElement
    }
    return null
  }

  const handleMouseUp = (e: React.MouseEvent) => {
    if ((e.target as Element).closest('.float-menu')) return
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      setMenu(null)
      return
    }
    const range = sel.getRangeAt(0)
    if (!sheetRef.current?.contains(range.commonAncestorContainer)) return
    const a = offsetOf(range.startContainer, range.startOffset)
    const b = offsetOf(range.endContainer, range.endOffset)
    if (a === null || b === null) {
      setMenu(null)
      return
    }
    const [from, to] = a <= b ? [a, b] : [b, a]
    if (from === to) {
      setMenu(null)
      return
    }
    const overlaps = doc.suggestions.some(
      (s) => Math.max(s.range.from, from) < Math.min(s.range.to, to),
    )
    if (overlaps) {
      setMenu(null)
      return
    }
    const r = range.getBoundingClientRect()
    const c = containerRef.current!.getBoundingClientRect()
    setMenu({ from, to, x: r.left + r.width / 2 - c.left, y: r.top - c.top, mode: 'menu', text: '' })
  }

  const create = (
    type: Suggestion['type'],
    range: { from: number; to: number },
    payload: string,
  ) => {
    onCreate({
      range,
      type,
      payload,
      author: 'user',
      status: type === 'comment' ? 'pending' : 'accepted',
    })
    setMenu(null)
    window.getSelection()?.removeAllRanges()
  }

  const submitCompose = () => {
    if (!menu || !menu.text.trim()) return
    const text = menu.text
    if (menu.mode === 'comment') create('comment', { from: menu.from, to: menu.to }, text)
    if (menu.mode === 'replace') create('substitution', { from: menu.from, to: menu.to }, text)
    if (menu.mode === 'insert') create('addition', { from: menu.to, to: menu.to }, text)
  }

  return (
    <div className="layout corrections" ref={containerRef} onMouseUp={handleMouseUp}>
      <div className="sheet" ref={sheetRef}>
        <pre className="prose">
          {(() => {
            let acc = 0
            return segments(doc).map((seg, i) => {
              const start = acc
              acc += seg.text.length
              if (seg.suggestion && absorbed.has(seg.suggestion.id)) return null
              return seg.suggestion ? (
                <Anchor
                  key={seg.suggestion.id}
                  s={seg.suggestion}
                  text={seg.text}
                  start={start}
                  selected={selected === seg.suggestion.id}
                  onSelect={() => onSelect(seg.suggestion!.id)}
                />
              ) : (
                <span key={`t${i}`} data-from={start}>
                  {seg.text}
                </span>
              )
            })
          })()}
        </pre>
      </div>
      {menu && menu.mode === 'menu' && (
        <div className="float-menu" style={{ left: menu.x, top: menu.y }}>
          <button onClick={() => setMenu({ ...menu, mode: 'comment' })}>Comment</button>
          <button onClick={() => create('deletion', { from: menu.from, to: menu.to }, '')}>
            Delete
          </button>
          <button onClick={() => setMenu({ ...menu, mode: 'replace' })}>Replace…</button>
          <button onClick={() => setMenu({ ...menu, mode: 'insert' })}>Insert after…</button>
        </div>
      )}
      {menu && menu.mode !== 'menu' && (
        <div className="float-menu compose" style={{ left: menu.x, top: menu.y }}>
          <textarea
            name="compose"
            rows={2}
            autoFocus
            placeholder={
              menu.mode === 'comment'
                ? 'Comment…'
                : menu.mode === 'replace'
                  ? 'Replacement text…'
                  : 'Text to insert…'
            }
            value={menu.text}
            onChange={(e) => setMenu({ ...menu, text: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submitCompose()
              if (e.key === 'Escape') setMenu(null)
            }}
          />
          <div className="compose-actions">
            <button className="primary" onClick={submitCompose} disabled={!menu.text.trim()}>
              Add
            </button>
            <button onClick={() => setMenu(null)}>Cancel</button>
          </div>
        </div>
      )}
      <div className="margin">
        <div className="sidebar-tools">
          <button
            className="undo"
            disabled={decidedCount === 0}
            onClick={() => setHideDecided((h) => !h)}
          >
            {hideDecided ? `Show decided (${decidedCount})` : `Hide decided (${decidedCount})`}
          </button>
        </div>
        <div className="kbd-hint">j/k navigate · a accept · x reject/dismiss · u undo</div>
        {hideDecided && ordered.length === 0 && (
          <div className="all-done">Nothing left to answer.</div>
        )}
        {ordered.map((s) => (
          <Card
            key={s.id}
            s={s}
            source={doc.source}
            rationales={rationales.get(s.id) ?? []}
            selected={selected === s.id}
            onSelect={() => selectFromCard(s.id)}
            onStatus={(status) => onStatus(s.id, status)}
            onNote={(note) => onNote(s.id, note)}
            onReplyTo={onReply}
          />
        ))}
      </div>
    </div>
  )
}
