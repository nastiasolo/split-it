import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.unmock('@/features/realtime/useRealtime')

// A fake Realtime channel that records subscriptions and lets the test fire events.
const handlers: Array<{ table: string; filter?: string; cb: () => void }> = []
let statusCb: ((status: string) => void) | undefined
const channel = {
  on: vi.fn((_type: string, opts: { table: string; filter?: string }, cb: () => void) => {
    handlers.push({ table: opts.table, filter: opts.filter, cb })
    return channel
  }),
  subscribe: vi.fn((cb: (status: string) => void) => {
    statusCb = cb
    return channel
  }),
}
const removeChannel = vi.fn(async () => 'ok')
const channelFactory = vi.fn(() => channel)

vi.mock('@/lib/supabase', () => ({ getSupabase: () => ({ channel: channelFactory, removeChannel }) }))
vi.mock('@/lib/env', () => ({ isSupabaseConfigured: true }))

const { useTripRealtime, useTripsRealtime, REFRESH_DELAY_MS } = await import('./useRealtime')

function setup() {
  const queryClient = new QueryClient()
  const invalidate = vi.spyOn(queryClient, 'invalidateQueries').mockResolvedValue()
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  return { invalidate, wrapper }
}

beforeEach(() => {
  vi.useFakeTimers()
  handlers.length = 0
  statusCb = undefined
  vi.clearAllMocks()
})
afterEach(() => vi.useRealTimers())

describe('useTripRealtime', () => {
  it('listens only to this trip and turns a burst of changes into one refresh', () => {
    const { invalidate, wrapper } = setup()
    const { unmount } = renderHook(() => useTripRealtime('t1'), { wrapper })

    expect(channelFactory).toHaveBeenCalledWith('trip:t1')
    expect(handlers.map((h) => [h.table, h.filter])).toEqual([
      ['expenses', 'trip_id=eq.t1'],
      ['trip_members', 'trip_id=eq.t1'],
      ['trips', 'id=eq.t1'],
      ['ideas', 'trip_id=eq.t1'],
    ])

    act(() => {
      handlers[0]?.cb()
      handlers[0]?.cb()
      handlers[1]?.cb()
    })
    expect(invalidate).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(REFRESH_DELAY_MS))
    expect(invalidate.mock.calls.map((c) => c[0]?.queryKey)).toEqual([
      ['trips', 'detail', 't1'],
      ['trips', 'list'],
      ['expenses'],
      ['invitations', 'trip', 't1'],
    ])

    unmount()
    expect(removeChannel).toHaveBeenCalledTimes(2)
  })

  it('a wishlist change refreshes only the wishlist', () => {
    const { invalidate, wrapper } = setup()
    renderHook(() => useTripRealtime('t1'), { wrapper })
    expect(channelFactory).toHaveBeenCalledWith('wishlist:t1')
    act(() => {
      handlers.find((h) => h.table === 'ideas')?.cb()
      vi.advanceTimersByTime(REFRESH_DELAY_MS)
    })
    expect(invalidate.mock.calls.map((c) => c[0]?.queryKey)).toEqual([['ideas', 't1']])
  })

  it('refetches after a reconnect, but not on the first connection', () => {
    const { invalidate, wrapper } = setup()
    renderHook(() => useTripRealtime('t1'), { wrapper })
    act(() => {
      statusCb?.('SUBSCRIBED')
      vi.advanceTimersByTime(REFRESH_DELAY_MS)
    })
    expect(invalidate).not.toHaveBeenCalled()
    act(() => {
      statusCb?.('CHANNEL_ERROR')
      statusCb?.('SUBSCRIBED')
      vi.advanceTimersByTime(REFRESH_DELAY_MS)
    })
    expect(invalidate).toHaveBeenCalled()
  })
})

describe('useTripsRealtime', () => {
  it('refreshes the trip list and pending invitations', () => {
    const { invalidate, wrapper } = setup()
    renderHook(() => useTripsRealtime(), { wrapper })
    expect(handlers.map((h) => h.table)).toEqual(['trip_members', 'trips', 'expenses'])
    act(() => {
      handlers[2]?.cb()
      vi.advanceTimersByTime(REFRESH_DELAY_MS)
    })
    expect(invalidate.mock.calls.map((c) => c[0]?.queryKey)).toEqual([['trips', 'list'], ['invitations', 'mine']])
  })
})
