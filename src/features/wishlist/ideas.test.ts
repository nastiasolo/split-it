import { describe, expect, it } from 'vitest'
import type { Idea, TripMember } from '@/types/domain'
import { canManageIdea, ideaAuthor, splitIdeas } from './ideas'

const idea = (id: string, over: Partial<Idea> = {}): Idea => ({
  id, tripId: 't', title: id, note: null, url: null, createdBy: 'bob', createdAt: '2026-11-01T10:00:00+00:00', doneAt: null, ...over,
})
const members: TripMember[] = [
  { userId: 'alice', displayName: 'Alice Jones', role: 'owner', joinedAt: '' },
  { userId: 'bob', displayName: 'Bob Smith', role: 'member', joinedAt: '' },
  { userId: 'erin', displayName: 'Erin', role: 'member', joinedAt: '' },
]

describe('splitIdeas', () => {
  it('puts the newest open ideas first and the most recently done first', () => {
    const { open, done } = splitIdeas([
      idea('old', { createdAt: '2026-11-01T10:00:00+00:00' }),
      idea('new', { createdAt: '2026-11-02T10:00:00.5+00:00' }),
      idea('done-late', { createdAt: '2026-11-01T10:00:00+00:00', doneAt: '2026-11-09T10:00:00+00:00' }),
      idea('done-early', { createdAt: '2026-11-08T10:00:00+00:00', doneAt: '2026-11-08T11:00:00+00:00' }),
    ])
    expect(open.map((i) => i.id)).toEqual(['new', 'old'])
    expect(done.map((i) => i.id)).toEqual(['done-late', 'done-early'])
  })
})

it('only the author and the trip owner can manage an idea', () => {
  expect(canManageIdea(idea('x'), 'bob', members)).toBe(true)
  expect(canManageIdea(idea('x'), 'alice', members)).toBe(true)
  expect(canManageIdea(idea('x'), 'erin', members)).toBe(false)
})

it('names the author, including people who left', () => {
  expect(ideaAuthor(idea('x'), 'bob', members)).toBe('You')
  expect(ideaAuthor(idea('x'), 'alice', members)).toBe('Bob')
  expect(ideaAuthor(idea('x', { createdBy: 'gone' }), 'alice', members)).toBe('Former member')
})
