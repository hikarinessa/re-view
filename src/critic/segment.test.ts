import { describe, expect, it } from 'vitest'
import { parse } from './parse'
import { segments } from './segment'

describe('segments', () => {
  it('covers the whole source with no gaps or duplication', () => {
    const doc = parse('a {--bad --}day, we {~~ship~>release~~} it{>>note<<}')
    const segs = segments(doc)
    expect(segs.map((s) => s.text).join('')).toBe(doc.source)
  })

  it('emits point suggestions as empty-text segments in position', () => {
    const doc = parse('a day{++ indeed++}!')
    const segs = segments(doc)
    expect(segs.map((s) => [s.text, s.suggestion?.type ?? null])).toEqual([
      ['a day', null],
      ['', 'addition'],
      ['!', null],
    ])
  })

  it('orders adjacent suggestions by position', () => {
    const doc = parse('{--a--}{++b++}c')
    const segs = segments(doc)
    expect(segs.map((s) => s.suggestion?.id ?? '-')).toEqual(['s1', 's2', '-'])
  })

  it('returns a single plain segment for an unannotated doc', () => {
    const doc = parse('just text')
    expect(segments(doc)).toEqual([{ text: 'just text' }])
  })
})
