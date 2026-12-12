// @vitest-environment node
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import vercel from '../vercel.json' with { type: 'json' }
import { previewHeaders } from './build-env.ts'

const csp = previewHeaders(vercel, undefined)['Content-Security-Policy'] ?? ''

describe('vercel.json', () => {
  it("allows exactly index.html's inline theme script by hash (update the hash when that script changes)", () => {
    const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
    const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1] ?? '')
    expect(inline).toHaveLength(1)
    const hash = createHash('sha256').update(inline[0] ?? '').digest('base64')
    expect(csp).toContain(`'sha256-${hash}'`)
    expect(csp).not.toContain('unsafe-inline')
    expect(csp).not.toContain('unsafe-eval')
  })

  it('serves the app for every route (deep links) and never caches the service worker long-term', () => {
    expect(vercel.rewrites).toEqual([{ source: '/(.*)', destination: '/index.html' }])
    const sw = vercel.headers.find((h) => h.source.includes('sw.js'))
    expect(sw?.headers).toContainEqual({ key: 'Cache-Control', value: 'no-cache' })
  })

  it('adds a local http Supabase origin to connect-src only for preview', () => {
    const local = previewHeaders(vercel, 'http://127.0.0.1:54321')['Content-Security-Policy']
    expect(local).toContain('connect-src http://127.0.0.1:54321 ws://127.0.0.1:54321')
    expect(previewHeaders(vercel, 'https://x.supabase.co')['Content-Security-Policy']).toBe(csp)
  })
})
