import type { ReviewDoc, Suggestion } from '../types'

/**
 * A run of source text, optionally owned by a suggestion. Point suggestions
 * (additions, point comments) yield segments with empty text. Plain segments
 * have no suggestion.
 */
export interface Segment {
  text: string
  suggestion?: Suggestion
}

/** Split the source into ordered render segments. Assumes non-overlapping ranges;
 * an overlapping range is clipped to start after the previous segment. */
export function segments(doc: ReviewDoc): Segment[] {
  const sorted = [...doc.suggestions].sort(
    (a, b) => a.range.from - b.range.from || a.range.to - b.range.to,
  )
  const out: Segment[] = []
  let cursor = 0
  for (const s of sorted) {
    const from = Math.max(s.range.from, cursor)
    const to = Math.max(s.range.to, from)
    if (from > cursor) out.push({ text: doc.source.slice(cursor, from) })
    out.push({ text: doc.source.slice(from, to), suggestion: s })
    cursor = to
  }
  if (cursor < doc.source.length) out.push({ text: doc.source.slice(cursor) })
  return out
}
