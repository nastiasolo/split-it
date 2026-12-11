import { toAppError } from '@/lib/errors'
import { getSupabase } from '@/lib/supabase'

export interface Profile {
  id: string
  displayName: string
}

export async function fetchProfile(userId: string): Promise<Profile> {
  // Explicit columns: `email` is intentionally not selectable (column privileges).
  const { data, error } = await getSupabase()
    .from('profiles')
    .select('id, display_name')
    .eq('id', userId)
    .single()
  if (error) throw toAppError(error)
  return { id: data.id, displayName: data.display_name }
}

export async function updateDisplayName(userId: string, displayName: string): Promise<void> {
  const { error } = await getSupabase().from('profiles').update({ display_name: displayName }).eq('id', userId)
  if (error) throw toAppError(error)
}
