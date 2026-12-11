import { describe, expect, it } from 'vitest'
import { AppError, getErrorMessage, toAppError } from './errors'

describe('toAppError', () => {
  it('passes AppError through unchanged', () => {
    const error = new AppError('conflict', 'Custom')
    expect(toAppError(error)).toBe(error)
  })
  it('maps an RLS/permission Postgres error to forbidden', () => {
    expect(toAppError({ code: '42501', message: 'new row violates row-level security' }).kind).toBe('forbidden')
  })
  it('maps network failures', () => {
    expect(toAppError(new TypeError('Failed to fetch')).kind).toBe('network')
  })
  it('never leaks raw database messages to the user', () => {
    const message = getErrorMessage({ code: 'XX000', message: 'internal: relation "secret" ...' })
    expect(message).toBe('Something went wrong. Please try again.')
  })
  it('shows messages our RPCs raise for users (P0001) as-is', () => {
    const error = toAppError({ code: 'P0001', message: 'Only the trip owner can invite people.' })
    expect(error.kind).toBe('validation')
    expect(error.message).toBe('Only the trip owner can invite people.')
  })
})
