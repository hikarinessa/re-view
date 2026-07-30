import { describe, expect, it } from 'vitest'
import { absorbedIds, attachedRationales } from './pair'
import { parse } from './parse'

describe('attachedRationales', () => {
  it('attaches a point comment flush against a deletion', () => {
    const doc = parse('a {--bad --}{>>@llm: hedging<<}day')
    const map = attachedRationales(doc)
    expect(map.get('s1')?.map((c) => c.id)).toEqual(['s2'])
  })

  it('attaches to substitutions and additions', () => {
    const doc = parse('we {~~ship~>release~~}{>>@llm: verb<<} it{++ now++}{>>@llm: urgency<<}')
    const map = attachedRationales(doc)
    expect(map.get('s1')?.map((c) => c.id)).toEqual(['s2'])
    expect(map.get('s3')?.map((c) => c.id)).toEqual(['s4'])
  })

  it('does not attach when text sits between edit and comment', () => {
    const doc = parse('a {--bad --}day.{>>@llm: hedging<<}')
    expect(attachedRationales(doc).size).toBe(0)
  })

  it('does not attach anchored or @user comments', () => {
    const doc = parse('a {--bad --}{==day==}{>>@llm: anchored<<} x{--y--}{>>@user: mine<<}')
    expect(attachedRationales(doc).size).toBe(0)
  })

  it('attaches an untagged comment (implicit llm layer)', () => {
    const doc = parse('a {--bad --}{>>hedging<<}day')
    expect(attachedRationales(doc).get('s1')?.length).toBe(1)
  })

  it('attaches a chain of adjacent point comments and reports absorbed ids', () => {
    const doc = parse('a {--bad --}{>>@llm: one<<}{>>@llm: two<<}day')
    const map = attachedRationales(doc)
    expect(map.get('s1')?.map((c) => c.id)).toEqual(['s2', 's3'])
    expect([...absorbedIds(map)]).toEqual(['s2', 's3'])
  })

  it('attaches to the nearest preceding edit when edits are adjacent', () => {
    const doc = parse('{--a--}{++b++}{>>@llm: why<<}c')
    const map = attachedRationales(doc)
    expect(map.has('s1')).toBe(false)
    expect(map.get('s2')?.map((c) => c.id)).toEqual(['s3'])
  })
})
