import type { Idea, TripMember } from '@/types/domain'

const newestFirst = (a: string, b: string) => (a < b ? 1 : a > b ? -1 : 0)

/** Open ideas (newest first) and done ideas (most recently done first). */
export function splitIdeas(ideas: Idea[]): { open: Idea[]; done: Idea[] } {
  return {
    open: ideas
      .filter((i) => i.doneAt === null)
      .sort((a, b) => newestFirst(a.createdAt, b.createdAt) || newestFirst(a.id, b.id)),
    done: ideas
      .filter((i) => i.doneAt !== null)
      .sort((a, b) => newestFirst(a.doneAt ?? '', b.doneAt ?? '') || newestFirst(a.id, b.id)),
  }
}

/** Whether to offer editing and deleting. The database enforces the same rule. */
export function canManageIdea(idea: Idea, userId: string, members: TripMember[]): boolean {
  return idea.createdBy === userId || members.some((m) => m.userId === userId && m.role === 'owner')
}

export function ideaAuthor(idea: Idea, userId: string, members: TripMember[]): string {
  if (idea.createdBy === userId) return 'You'
  return members.find((m) => m.userId === idea.createdBy)?.displayName.split(' ')[0] ?? 'Former member'
}
