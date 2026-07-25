import { describe, expect, it } from 'vitest'
import { parse } from './parse'

describe('parse', () => {
  it('extracts a deletion, keeping the deleted text in source', () => {
    const r = parse('a {--bad --}day')
    expect(r.source).toBe('a bad day')
    expect(r.suggestions).toHaveLength(1)
    expect(r.suggestions[0]).toMatchObject({
      type: 'deletion',
      range: { from: 2, to: 6 },
      payload: '',
      status: 'pending',
    })
  })

  it('extracts an addition as a point range, added text only in payload', () => {
    const r = parse('a day{++ indeed++}')
    expect(r.source).toBe('a day')
    expect(r.suggestions[0]).toMatchObject({
      type: 'addition',
      range: { from: 5, to: 5 },
      payload: ' indeed',
    })
  })

  it('extracts a substitution covering the old text', () => {
    const r = parse('we {~~ship~>release~~} it')
    expect(r.source).toBe('we ship it')
    expect(r.suggestions[0]).toMatchObject({
      type: 'substitution',
      range: { from: 3, to: 7 },
      payload: 'release',
    })
  })

  it('extracts a point comment and its author tag', () => {
    const r = parse('done{>>@llm: is it though?<<}')
    expect(r.source).toBe('done')
    expect(r.suggestions[0]).toMatchObject({
      type: 'comment',
      range: { from: 4, to: 4 },
      payload: 'is it though?',
      author: 'llm',
    })
  })

  it('leaves author undefined on untagged comments', () => {
    const r = parse('done{>>plain note<<}')
    expect(r.suggestions[0].author).toBeUndefined()
    expect(r.suggestions[0].payload).toBe('plain note')
  })

  it('binds highlight + comment into one anchored comment', () => {
    const r = parse('We think {==the metrics==}{>>@llm: which metrics?<<} agree.')
    expect(r.source).toBe('We think the metrics agree.')
    expect(r.suggestions[0]).toMatchObject({
      type: 'comment',
      range: { from: 9, to: 20 },
      payload: 'which metrics?',
      author: 'llm',
    })
  })

  it('keeps a bare highlight as an empty-bodied anchored comment', () => {
    const r = parse('mind {==this part==} here')
    expect(r.source).toBe('mind this part here')
    expect(r.suggestions[0]).toMatchObject({
      type: 'comment',
      range: { from: 5, to: 14 },
      payload: '',
    })
  })

  it('handles adjacent annotations without swallowing text', () => {
    const r = parse('{--a--}{++b++}c')
    expect(r.source).toBe('ac')
    expect(r.suggestions[0]).toMatchObject({ type: 'deletion', range: { from: 0, to: 1 } })
    expect(r.suggestions[1]).toMatchObject({ type: 'addition', range: { from: 1, to: 1 } })
  })

  it('handles multi-line annotations', () => {
    const r = parse('x{--one\ntwo--}y')
    expect(r.source).toBe('xone\ntwoy')
    expect(r.suggestions[0].range).toEqual({ from: 1, to: 8 })
  })

  it('assigns sequential ids in document order', () => {
    const r = parse('{--a--} {++b++} {>>c<<}')
    expect(r.suggestions.map((s) => s.id)).toEqual(['s1', 's2', 's3'])
  })

  it('warns on stray markers instead of silently dropping them', () => {
    const r = parse('line one\noops --} here')
    expect(r.warnings).toHaveLength(1)
    expect(r.warnings[0].line).toBe(2)
    expect(r.source).toContain('--}')
  })

  it('parses a clean document to itself with no suggestions', () => {
    const md = '# Title\n\nJust prose with *emphasis* and `code`.\n'
    const r = parse(md)
    expect(r.source).toBe(md)
    expect(r.suggestions).toHaveLength(0)
    expect(r.warnings).toHaveLength(0)
  })
})
