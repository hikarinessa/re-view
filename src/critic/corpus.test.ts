import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { secondPassExport } from './export'
import { parse } from './parse'

// Every samples/*.annotated.md must parse without warnings and round-trip losslessly.
// Drop real annotated documents into samples/ to grow the corpus.
const dir = join(process.cwd(), 'samples')
const files = readdirSync(dir).filter((f) => f.endsWith('.annotated.md'))

describe('sample corpus', () => {
  it('has at least one sample', () => {
    expect(files.length).toBeGreaterThan(0)
  })

  it.each(files)('%s round-trips losslessly', (f) => {
    const input = readFileSync(join(dir, f), 'utf8')
    const doc = parse(input)
    expect(doc.warnings).toEqual([])
    expect(secondPassExport(doc)).toBe(input)
  })
})
