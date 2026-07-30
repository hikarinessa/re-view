import type { ReviewDoc, Suggestion } from '../types'

/**
 * A splice against the source: copy up to `pos`, emit `insert`, resume copying at `end`.
 * A pure insertion has pos === end. If pos falls inside a region already consumed by an
 * earlier op, the insert is emitted at the current output position (clamping).
 */
interface Op {
  pos: number
  end: number
  insert: string
}

function render(source: string, ops: Op[]): string {
  const sorted = [...ops].sort((a, b) => a.pos - b.pos)
  let out = ''
  let cursor = 0
  for (const op of sorted) {
    if (op.pos > cursor) {
      out += source.slice(cursor, op.pos)
      cursor = op.pos
    }
    out += op.insert
    if (op.end > cursor) cursor = op.end
  }
  return out + source.slice(cursor)
}

function editOp(s: Suggestion): Op {
  switch (s.type) {
    case 'deletion':
      return { pos: s.range.from, end: s.range.to, insert: '' }
    case 'addition':
      return { pos: s.range.from, end: s.range.from, insert: s.payload }
    case 'substitution':
      return { pos: s.range.from, end: s.range.to, insert: s.payload }
    default:
      throw new Error(`Not an edit suggestion: ${s.type}`)
  }
}

/**
 * The "after" document: accepted edits applied, surviving comments materialized as
 * standard markdown footnotes. Pending edits are not applied; rejected comments are dropped.
 */
export function cleanExport(doc: ReviewDoc): string {
  const ops: Op[] = []

  const comments = doc.suggestions
    .filter((s) => s.type === 'comment' && s.status !== 'rejected' && s.payload)
    .sort((a, b) => a.range.to - b.range.to)
  comments.forEach((c, i) =>
    ops.push({ pos: c.range.to, end: c.range.to, insert: `[^${i + 1}]` }),
  )
  const footnote = (c: Suggestion) =>
    c.reply?.trim() ? `${c.payload} — @user: ${c.reply.trim()}` : c.payload

  for (const s of doc.suggestions) {
    if (s.type !== 'comment' && s.status === 'accepted') ops.push(editOp(s))
  }

  let out = render(doc.source, ops)
  if (comments.length) {
    out =
      out.replace(/\n*$/, '') +
      '\n\n' +
      comments.map((c, i) => `[^${i + 1}]: ${footnote(c)}`).join('\n') +
      '\n'
  }
  return out
}

/**
 * The document that goes back to the LLM: accepted edits applied silently, pending edits
 * re-emitted as CriticMarkup, rejections recorded as anchored comments (with the user's
 * note) so the next pass sees what failed and why. Rejected comments are dropped.
 */
export function secondPassExport(doc: ReviewDoc): string {
  const ops: Op[] = []

  for (const s of doc.suggestions) {
    const { from, to } = s.range
    const orig = doc.source.slice(from, to)

    if (s.type === 'comment') {
      if (s.status === 'rejected') {
        // The comment is dismissed, but a user reply always survives into the next pass.
        const rep = s.reply?.trim()
        if (rep) {
          const insert = from === to ? `{>>@user: ${rep}<<}` : `{==${orig}==}{>>@user: ${rep}<<}`
          ops.push({ pos: from, end: to, insert })
        }
        continue
      }
      const tag = s.author ? `@${s.author}: ` : ''
      const reply = s.reply?.trim() ? `{>>@user: ${s.reply.trim()}<<}` : ''
      const comment = (s.payload ? `{>>${tag}${s.payload}<<}` : '') + reply
      if (from === to) {
        if (comment) ops.push({ pos: from, end: from, insert: comment })
      } else {
        ops.push({ pos: from, end: to, insert: `{==${orig}==}${comment}` })
      }
      continue
    }

    if (s.status === 'accepted') {
      ops.push(editOp(s))
      continue
    }

    if (s.status === 'pending') {
      const markup =
        s.type === 'deletion'
          ? `{--${orig}--}`
          : s.type === 'addition'
            ? `{++${s.payload}++}`
            : `{~~${orig}~>${s.payload}~~}`
      ops.push({ pos: from, end: to, insert: markup })
      continue
    }

    // Rejected: original text stands; the decision travels as an anchored comment.
    const note = s.note ? ` — ${s.note}` : ''
    if (s.type === 'addition') {
      ops.push({
        pos: from,
        end: from,
        insert: `{>>@user: rejected addition "${s.payload}"${note}<<}`,
      })
    } else if (s.type === 'deletion') {
      ops.push({ pos: from, end: to, insert: `{==${orig}==}{>>@user: rejected deletion${note}<<}` })
    } else {
      ops.push({
        pos: from,
        end: to,
        insert: `{==${orig}==}{>>@user: rejected change to "${s.payload}"${note}<<}`,
      })
    }
  }

  return render(doc.source, ops)
}
