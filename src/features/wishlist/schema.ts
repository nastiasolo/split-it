import { z } from '@/lib/zod'
import type { Idea } from '@/types/domain'
import type { IdeaInput } from './api'

const LINK_MESSAGE = 'Enter a web link, like https://example.com.'

/**
 * Turns what was typed or pasted into a full web link: "maps.app.goo.gl/abc" gets https://.
 * Returns null if it isn't a web link (including other schemes, such as javascript:).
 */
export function normalizeLink(typed: string): string | null {
  const text = typed.trim()
  if (/\s/.test(text)) return null
  let link = text
  if (!/^https?:\/\//i.test(text)) {
    // "name:" is another scheme, unless digits follow: then it's a host and port.
    if (/^[a-z][a-z\d+.-]*:(?!\d)/i.test(text) || !text.includes('.')) return null
    link = `https://${text.replace(/^\/\//, '')}`
  }
  return URL.canParse(link) ? link : null
}

/** Mirrors the checks in the database's wishlist functions. */
export const ideaFormSchema = z.object({
  title: z.string().trim().min(1, 'Give the idea a title.').max(120, 'Use at most 120 characters.'),
  note: z.string().trim().max(500, 'Use at most 500 characters.'),
  url: z
    .string()
    .trim()
    .refine((v) => v === '' || normalizeLink(v) !== null, LINK_MESSAGE)
    .refine((v) => (normalizeLink(v) ?? '').length <= 2000, 'This link is too long.'),
})

export type IdeaFormValues = z.infer<typeof ideaFormSchema>

export const EMPTY_IDEA: IdeaFormValues = { title: '', note: '', url: '' }

export function ideaToValues(idea: Idea): IdeaFormValues {
  return { title: idea.title, note: idea.note ?? '', url: idea.url ?? '' }
}

export function toIdeaInput(values: IdeaFormValues): IdeaInput {
  return { title: values.title, note: values.note || null, url: values.url ? normalizeLink(values.url) : null }
}
