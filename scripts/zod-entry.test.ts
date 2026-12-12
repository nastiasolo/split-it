// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? sourceFiles(path) : /\.tsx?$/.test(name) ? [path] : []
  })
}

describe('zod entry point', () => {
  it("app code imports z from '@/lib/zod' (keeps eval off for the CSP), never from 'zod' directly", () => {
    const offenders = sourceFiles(new URL('../src', import.meta.url).pathname).filter(
      (f) => !f.endsWith(join('lib', 'zod.ts')) && /from ['"]zod(\/[^'"]*)?['"]/.test(readFileSync(f, 'utf8')),
    )
    expect(offenders).toEqual([])
  })
})
