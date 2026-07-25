import type { ParseResult, ParseWarning, Suggestion } from '../types'

// One alternation, tried in order at each position. A highlight directly followed by a
// comment must come before the standalone forms so the pair binds as one anchored comment.
const TOKEN = new RegExp(
  [
    '\\{--([\\s\\S]*?)--\\}', // 1: deletion
    '\\{\\+\\+([\\s\\S]*?)\\+\\+\\}', // 2: addition
    '\\{~~([\\s\\S]*?)~>([\\s\\S]*?)~~\\}', // 3, 4: substitution old ~> new
    '\\{==([\\s\\S]*?)==\\}\\{>>([\\s\\S]*?)<<\\}', // 5, 6: highlight + anchored comment
    '\\{==([\\s\\S]*?)==\\}', // 7: bare highlight
    '\\{>>([\\s\\S]*?)<<\\}', // 8: point comment
  ].join('|'),
  'g',
)

const STRAY = /\{--|--\}|\{\+\+|\+\+\}|\{~~|~~\}|\{==|==\}|\{>>|<<\}/g

const AUTHOR = /^@([A-Za-z0-9_-]+):\s*/

function splitAuthor(raw: string): { author?: string; body: string } {
  const m = AUTHOR.exec(raw)
  return m ? { author: m[1], body: raw.slice(m[0].length) } : { body: raw }
}

function lineAt(text: string, index: number): number {
  let line = 1
  for (let i = 0; i < index; i++) if (text[i] === '\n') line++
  return line
}

/**
 * Split a CriticMarkup-annotated markdown file into clean source text plus
 * suggestion objects whose ranges index into that clean text.
 */
export function parse(input: string): ParseResult {
  let source = ''
  const suggestions: Suggestion[] = []
  let last = 0
  let n = 0

  const push = (s: Omit<Suggestion, 'id' | 'status'>) =>
    suggestions.push({ id: `s${++n}`, status: 'pending', ...s })

  for (const m of input.matchAll(TOKEN)) {
    source += input.slice(last, m.index)
    const at = source.length
    const [del, add, subOld, subNew, hlText, hlComment, hlOnly, pointComment] = m.slice(1)

    if (del !== undefined) {
      source += del
      push({ range: { from: at, to: at + del.length }, type: 'deletion', payload: '' })
    } else if (add !== undefined) {
      push({ range: { from: at, to: at }, type: 'addition', payload: add })
    } else if (subOld !== undefined) {
      source += subOld
      push({ range: { from: at, to: at + subOld.length }, type: 'substitution', payload: subNew ?? '' })
    } else if (hlText !== undefined) {
      source += hlText
      const { author, body } = splitAuthor(hlComment ?? '')
      push({ range: { from: at, to: at + hlText.length }, type: 'comment', payload: body, author })
    } else if (hlOnly !== undefined) {
      source += hlOnly
      push({ range: { from: at, to: at + hlOnly.length }, type: 'comment', payload: '' })
    } else if (pointComment !== undefined) {
      const { author, body } = splitAuthor(pointComment)
      push({ range: { from: at, to: at }, type: 'comment', payload: body, author })
    }
    last = m.index + m[0].length
  }
  source += input.slice(last)

  const warnings: ParseWarning[] = []
  for (const m of source.matchAll(STRAY)) {
    warnings.push({
      message: `Stray CriticMarkup marker "${m[0]}" — annotation may be malformed and was left as plain text`,
      line: lineAt(source, m.index),
    })
  }

  return { source, suggestions, warnings }
}
