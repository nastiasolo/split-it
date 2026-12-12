import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/lib/errors'
import { queryClient } from './queryClient'

const defaults = queryClient.getDefaultOptions()
const retry = defaults.queries?.retry as (count: number, error: unknown) => boolean

afterEach(() => vi.restoreAllMocks())

describe('queryClient offline behaviour', () => {
  it('always runs requests (fail fast offline) and has no offline mutation queue', () => {
    expect(defaults.queries?.networkMode).toBe('always')
    expect(defaults.mutations?.networkMode).toBe('always')
    expect(defaults.mutations?.retry).toBe(false)
  })

  it('refetches when the connection returns', () => {
    expect(defaults.queries?.refetchOnReconnect).toBe(true)
  })

  it('retries network errors online but not while offline', () => {
    const offline = new AppError('network', 'offline')
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    expect(retry(0, offline)).toBe(true)
    expect(retry(2, offline)).toBe(false)
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    expect(retry(0, offline)).toBe(false)
  })

  it('never retries errors a retry cannot fix', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    expect(retry(0, new AppError('forbidden', 'no'))).toBe(false)
  })
})
