// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import vectors from '../src/lib/money/test-vectors.json' with { type: 'json' }
// @ts-expect-error -- plain .mjs build script without type declarations
import { generate, OUTPUT } from './generate-money-parity-tests.mjs'

describe('SQL money parity tests', () => {
  it('are generated from the current test vectors (run: node scripts/generate-money-parity-tests.mjs)', () => {
    expect(readFileSync(OUTPUT, 'utf8')).toBe(generate(vectors))
  })
})
