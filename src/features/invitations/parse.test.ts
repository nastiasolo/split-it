import { describe, expect, it } from 'vitest'
import { formatInvitationCode, invitationUrl } from './api'
import { parseJoinInput } from './parse'

const TOKEN = 'q7Zk3xV9_wL2-pR8mN4bT6yH1cJ5dF0gS3aE7uI9oKx' // 43 chars, URL-safe base64

describe('parseJoinInput', () => {
  it.each(['ABCD-EFGH', 'abcd efgh', ' abcdefgh ', 'AbCd–EfGh'])('normalises the code %j', (input) => {
    expect(parseJoinInput(input)).toEqual({ kind: 'code', value: 'ABCDEFGH' })
  })

  it('extracts the token from a pasted invitation link', () => {
    expect(parseJoinInput(`https://split-it.app/join/${TOKEN}`)).toEqual({ kind: 'token', value: TOKEN })
  })

  it.each(['', 'ABC', 'ABCD-EFGH-J', 'https://split-it.app/join/short'])('rejects %j', (input) => {
    expect(parseJoinInput(input)).toBeNull()
  })
})

describe('invitation formatting', () => {
  it('shows codes in two groups of four', () => {
    expect(formatInvitationCode('ABCDEFGH')).toBe('ABCD-EFGH')
  })

  it('builds the join URL on the given origin', () => {
    expect(invitationUrl(TOKEN, 'https://example.com')).toBe(`https://example.com/join/${TOKEN}`)
    expect(invitationUrl(TOKEN, 'https://example.com/')).toBe(`https://example.com/join/${TOKEN}`)
  })
})
