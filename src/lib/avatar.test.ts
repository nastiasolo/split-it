import { describe, expect, it } from 'vitest'
import { avatarFill, initials } from './avatar'

describe('initials', () => {
  it.each([
    ['Anna Larsen', 'AL'],
    ['maria', 'M'],
    ['  Jean  Paul  Sartre ', 'JS'],
    ['', '?'],
  ])('%j → %s', (name, expected) => expect(initials(name)).toBe(expected))
})

describe('avatarFill', () => {
  it('is stable for the same id', () => {
    expect(avatarFill('u-anna')).toBe(avatarFill('u-anna'))
  })
})
