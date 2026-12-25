import { describe, expect, it } from 'vitest'
import { ideaFormSchema, normalizeLink, toIdeaInput } from './schema'

describe('normalizeLink', () => {
  it.each([
    [' https://example.com/a?b=1 ', 'https://example.com/a?b=1'],
    ['http://example.com', 'http://example.com'],
    ['maps.app.goo.gl/abc', 'https://maps.app.goo.gl/abc'],
    ['//example.com', 'https://example.com'],
    ['example.com:8080/x', 'https://example.com:8080/x'],
  ])('accepts %s', (typed, link) => expect(normalizeLink(typed)).toBe(link))

  it.each(['javascript:alert(1)', 'JavaScript:alert(document.cookie)', 'data:text/html,x', 'ftp://example.com', 'mailto:a@example.com', 'nice cafe', 'cafe', 'https://', 'https://a.com/x y'])(
    'rejects %s',
    (typed) => expect(normalizeLink(typed)).toBeNull(),
  )
})

describe('ideaFormSchema', () => {
  const parse = (v: Partial<Record<'title' | 'note' | 'url', string>>) => ideaFormSchema.safeParse({ title: 'x', note: '', url: '', ...v })

  it('trims text and turns empty optional fields into null', () => {
    const values = ideaFormSchema.parse({ title: '  Wat Arun ', note: '  ', url: '' })
    expect(toIdeaInput(values)).toEqual({ title: 'Wat Arun', note: null, url: null })
  })
  it('enforces the same limits as the database', () => {
    expect(parse({ title: '   ' }).success).toBe(false)
    expect(parse({ title: 't'.repeat(120), note: 'n'.repeat(500) }).success).toBe(true)
    expect(parse({ title: 't'.repeat(121) }).success).toBe(false)
    expect(parse({ note: 'n'.repeat(501) }).success).toBe(false)
    expect(parse({ url: `e.com/${'u'.repeat(2000)}` }).success).toBe(false)
    expect(parse({ url: 'javascript:alert(1)' }).success).toBe(false)
  })
})
