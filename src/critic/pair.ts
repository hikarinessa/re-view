import type { ReviewDoc, Suggestion } from '../types'

const EDIT_TYPES = new Set<Suggestion['type']>(['deletion', 'addition', 'substitution'])

/**
 * Point comments authored by the LLM that sit flush against an edit — at a
 * deletion/substitution's end or an addition's insertion point, with nothing
 * between the tokens — are that edit's rationale. They render inside the edit's
 * card and follow its decision. Anchored comments ({==text==}) and @user
 * comments never attach. Adjacency uses parse order, so a chain of point
 * comments directly after the edit all attach to it.
 */
export function attachedRationales(doc: ReviewDoc): Map<string, Suggestion[]> {
  const map = new Map<string, Suggestion[]>()
  const list = doc.suggestions
  for (let i = 0; i < list.length; i++) {
    const edit = list[i]
    if (!EDIT_TYPES.has(edit.type)) continue
    const anchor = edit.type === 'addition' ? edit.range.from : edit.range.to
    const chain: Suggestion[] = []
    for (let j = i + 1; j < list.length; j++) {
      const c = list[j]
      const isAttachable =
        c.type === 'comment' &&
        c.range.from === anchor &&
        c.range.to === anchor &&
        (c.author === undefined || c.author === 'llm')
      if (!isAttachable) break
      chain.push(c)
    }
    if (chain.length) map.set(edit.id, chain)
  }
  return map
}

/** Ids of every comment absorbed as a rationale. */
export function absorbedIds(rationales: Map<string, Suggestion[]>): Set<string> {
  const ids = new Set<string>()
  for (const chain of rationales.values()) for (const c of chain) ids.add(c.id)
  return ids
}
