/**
 * Wishlist data access (Supabase). Reads are protected by Row Level Security; writes go
 * through database functions, which check who may do what.
 */
import { toAppError } from '@/lib/errors'
import { getSupabase } from '@/lib/supabase'
import type { Idea } from '@/types/domain'

export interface IdeaInput {
  title: string
  note: string | null
  url: string | null
}

export async function fetchIdeas(tripId: string): Promise<Idea[]> {
  const { data, error } = await getSupabase()
    .from('ideas')
    .select('id, trip_id, title, note, url, created_by, created_at, done_at')
    .eq('trip_id', tripId)
    // Members can still read deleted ideas (Realtime needs that), so leave them out here.
    .is('deleted_at', null)
  if (error) throw toAppError(error)
  return data.map((row) => ({
    id: row.id,
    tripId: row.trip_id,
    title: row.title,
    note: row.note,
    url: row.url,
    createdBy: row.created_by,
    createdAt: row.created_at,
    doneAt: row.done_at,
  }))
}

/** Left-out optional arguments are stored as null by the database functions. */
function toRpcArgs(input: IdeaInput) {
  return { p_title: input.title, p_note: input.note ?? undefined, p_url: input.url ?? undefined }
}

export async function createIdea(tripId: string, input: IdeaInput): Promise<void> {
  const { error } = await getSupabase().rpc('create_idea', { p_trip_id: tripId, ...toRpcArgs(input) })
  if (error) throw toAppError(error)
}

export async function updateIdea(ideaId: string, input: IdeaInput): Promise<void> {
  const { error } = await getSupabase().rpc('update_idea', { p_idea_id: ideaId, ...toRpcArgs(input) })
  if (error) throw toAppError(error)
}

export async function setIdeaDone(ideaId: string, done: boolean): Promise<void> {
  const { error } = await getSupabase().rpc('set_idea_done', { p_idea_id: ideaId, p_done: done })
  if (error) throw toAppError(error)
}

export async function deleteIdea(ideaId: string): Promise<void> {
  const { error } = await getSupabase().rpc('delete_idea', { p_idea_id: ideaId })
  if (error) throw toAppError(error)
}
