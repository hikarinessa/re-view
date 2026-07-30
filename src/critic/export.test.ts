import { describe, expect, it } from 'vitest'
import { cleanExport, secondPassExport } from './export'
import { parse } from './parse'
import type { ReviewDoc, SuggestionStatus } from '../types'

const FIXTURE = `# Notes on the plan{>>@llm: consider a shorter title<<}

The team {--really --}wants to {~~ship~>release~~} the feature by June.
{++Add a summary paragraph here.++}
We think {==the metrics==}{>>@llm: which metrics?<<} support this.
`

function withStatuses(doc: ReviewDoc, statuses: Record<string, SuggestionStatus>): ReviewDoc {
  return {
    ...doc,
    suggestions: doc.suggestions.map((s) =>
      statuses[s.id] ? { ...s, status: statuses[s.id] } : s,
    ),
  }
}

describe('round-trip', () => {
  it('parse → secondPassExport with everything pending reproduces the input', () => {
    const doc = parse(FIXTURE)
    expect(secondPassExport(doc)).toBe(FIXTURE)
  })

  it('round-trips adjacent and multi-line annotations', () => {
    const input = 'x{--one\ntwo--}{++three++}y {==z==}\n'
    expect(secondPassExport(parse(input))).toBe(input)
  })

  it('re-parsing a pending second-pass export yields the same suggestions', () => {
    const doc = parse(FIXTURE)
    const again = parse(secondPassExport(doc))
    expect(again.source).toBe(doc.source)
    expect(again.suggestions).toEqual(doc.suggestions)
  })
})

describe('cleanExport', () => {
  it('applies accepted edits', () => {
    const doc = withStatuses(parse('a {--bad --}day, we {~~ship~>release~~} it'), {
      s1: 'accepted',
      s2: 'accepted',
    })
    expect(cleanExport(doc)).toBe('a day, we release it')
  })

  it('does not apply pending or rejected edits', () => {
    const doc = withStatuses(parse('a {--bad --}day{++ indeed++}'), { s2: 'rejected' })
    expect(cleanExport(doc)).toBe('a bad day')
  })

  it('materializes comments as footnotes numbered by position', () => {
    const doc = parse('One{>>first note<<} and two{>>second note<<}.\n')
    expect(cleanExport(doc)).toBe(
      'One[^1] and two[^2].\n\n[^1]: first note\n[^2]: second note\n',
    )
  })

  it('includes a reply in the footnote', () => {
    const doc = parse('done{>>@llm: check the numbers<<}')
    doc.suggestions[0].reply = 'checked, they hold'
    expect(cleanExport(doc)).toBe(
      'done[^1]\n\n[^1]: check the numbers — @user: checked, they hold\n',
    )
  })

  it('drops rejected comments and bare highlights', () => {
    const doc = withStatuses(parse('keep {==this==} and{>>drop me<<} go'), { s2: 'rejected' })
    expect(cleanExport(doc)).toBe('keep this and go')
  })

  it('anchors a footnote right after highlighted text, surviving an adjacent accepted edit', () => {
    const doc = withStatuses(
      parse('We {~~ship~>release~~} {==the build==}{>>which one?<<} today.\n'),
      { s1: 'accepted' },
    )
    expect(cleanExport(doc)).toBe('We release the build[^1] today.\n\n[^1]: which one?\n')
  })
})

describe('secondPassExport', () => {
  it('applies accepted edits silently', () => {
    const doc = withStatuses(parse('a {--bad --}day'), { s1: 'accepted' })
    expect(secondPassExport(doc)).toBe('a day')
  })

  it('records a rejected deletion as an anchored comment with the note', () => {
    const doc = parse('a {--bad --}day')
    doc.suggestions[0].status = 'rejected'
    doc.suggestions[0].note = 'keep the emphasis'
    expect(secondPassExport(doc)).toBe(
      'a {==bad ==}{>>@user: rejected deletion — keep the emphasis<<}day',
    )
  })

  it('records a rejected addition without a range', () => {
    const doc = parse('a day{++ indeed++}')
    doc.suggestions[0].status = 'rejected'
    expect(secondPassExport(doc)).toBe('a day{>>@user: rejected addition " indeed"<<}')
  })

  it('records a rejected substitution with old text highlighted', () => {
    const doc = parse('we {~~ship~>release~~} it')
    doc.suggestions[0].status = 'rejected'
    doc.suggestions[0].note = 'ship is the word'
    expect(secondPassExport(doc)).toBe(
      'we {==ship==}{>>@user: rejected change to "release" — ship is the word<<} it',
    )
  })

  it('keeps pending suggestions as CriticMarkup alongside decisions', () => {
    const doc = withStatuses(parse('a {--bad --}day, we {~~ship~>release~~} it'), {
      s1: 'accepted',
    })
    expect(secondPassExport(doc)).toBe('a day, we {~~ship~>release~~} it')
  })

  it('keeps a user reply when the comment itself is dismissed', () => {
    const doc = parse('a {--bad --}{>>@llm: hedging<<}day')
    doc.suggestions[0].status = 'accepted'
    doc.suggestions[1].status = 'rejected'
    doc.suggestions[1].reply = 'agree'
    expect(secondPassExport(doc)).toBe('a {>>@user: agree<<}day')
  })

  it('drops a dismissed comment with no reply entirely', () => {
    const doc = parse('a {--bad --}{>>@llm: hedging<<}day')
    doc.suggestions[0].status = 'accepted'
    doc.suggestions[1].status = 'rejected'
    expect(secondPassExport(doc)).toBe('a day')
  })

  it('round-trips an edit with its adjacent rationale while pending', () => {
    const input = 'a {--bad --}{>>@llm: hedging<<}day{++ indeed++}{>>@llm: emphasis<<}\n'
    expect(secondPassExport(parse(input))).toBe(input)
  })

  it('appends a reply as an adjacent @user comment', () => {
    const doc = parse('We think {==the metrics==}{>>@llm: which metrics?<<} agree.')
    doc.suggestions[0].reply = 'the retention ones'
    expect(secondPassExport(doc)).toBe(
      'We think {==the metrics==}{>>@llm: which metrics?<<}{>>@user: the retention ones<<} agree.',
    )
  })

  it('applies user-created edits silently when accepted', () => {
    const doc = parse('a bad day')
    doc.suggestions.push({
      id: 'u1',
      range: { from: 2, to: 6 },
      type: 'deletion',
      payload: '',
      author: 'user',
      status: 'accepted',
    })
    expect(secondPassExport(doc)).toBe('a day')
    expect(cleanExport(doc)).toBe('a day')
  })

  it('carries user-authored comments added in the app', () => {
    const doc = parse('The plan is fine.')
    doc.suggestions.push({
      id: 'u1',
      range: { from: 4, to: 8 },
      type: 'comment',
      payload: 'expand this section',
      author: 'luz',
      status: 'pending',
    })
    expect(secondPassExport(doc)).toBe('The {==plan==}{>>@luz: expand this section<<} is fine.')
  })
})
