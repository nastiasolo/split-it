/**
 * Live updates via Supabase Realtime.
 *
 * Each change notification is only a signal: we refetch through the normal (RLS-protected)
 * queries instead of trusting the payload. Realtime itself also applies RLS, so nobody
 * receives changes for trips they can't read.
 */
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { useEffect } from 'react'
import { tripKeys } from '@/features/trips/hooks'
import { ideaKeys } from '@/features/wishlist/hooks'
import { isSupabaseConfigured } from '@/lib/env'
import { getSupabase } from '@/lib/supabase'

/** A burst of changes (an edit touches several rows) becomes one refetch. */
export const REFRESH_DELAY_MS = 300

type Table = 'trips' | 'trip_members' | 'expenses' | 'ideas'

function subscribe(
  queryClient: QueryClient,
  name: string,
  tables: { table: Table; filter?: string }[],
  refresh: (qc: QueryClient) => void,
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  let subscribedBefore = false
  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(() => refresh(queryClient), REFRESH_DELAY_MS)
  }

  const supabase = getSupabase()
  let channel: RealtimeChannel = supabase.channel(name)
  for (const { table, filter } of tables) {
    channel = channel.on('postgres_changes', { event: '*', schema: 'public', table, ...(filter ? { filter } : {}) }, schedule)
  }
  channel.subscribe((status) => {
    if (status !== 'SUBSCRIBED') return
    // After a reconnect we may have missed changes: refetch once.
    if (subscribedBefore) schedule()
    subscribedBefore = true
  })

  return () => {
    clearTimeout(timer)
    void supabase.removeChannel(channel)
  }
}

/** Keeps one trip's screens live while they're open. */
export function useTripRealtime(tripId: string) {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!tripId || !isSupabaseConfigured) return
    const stopTrip = subscribe(
      queryClient,
      `trip:${tripId}`,
      [
        { table: 'expenses', filter: `trip_id=eq.${tripId}` },
        { table: 'trip_members', filter: `trip_id=eq.${tripId}` },
        { table: 'trips', filter: `id=eq.${tripId}` },
      ],
      (qc) => {
        void qc.invalidateQueries({ queryKey: tripKeys.detail(tripId) })
        void qc.invalidateQueries({ queryKey: tripKeys.list })
        void qc.invalidateQueries({ queryKey: ['expenses'] })
        void qc.invalidateQueries({ queryKey: ['invitations', 'trip', tripId] })
      },
    )
    // Its own channel, so a wishlist change doesn't refetch expenses and balances (or the reverse).
    const stopWishlist = subscribe(
      queryClient,
      `wishlist:${tripId}`,
      [{ table: 'ideas', filter: `trip_id=eq.${tripId}` }],
      (qc) => void qc.invalidateQueries({ queryKey: ideaKeys.list(tripId) }),
    )
    return () => {
      stopTrip()
      stopWishlist()
    }
  }, [tripId, queryClient])
}

/** Keeps the dashboard live: new trips, joins, totals. RLS limits events to the user's trips. */
export function useTripsRealtime() {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!isSupabaseConfigured) return
    return subscribe(
      queryClient,
      'my-trips',
      [{ table: 'trip_members' }, { table: 'trips' }, { table: 'expenses' }],
      (qc) => {
        void qc.invalidateQueries({ queryKey: tripKeys.list })
        void qc.invalidateQueries({ queryKey: ['invitations', 'mine'] })
      },
    )
  }, [queryClient])
}
