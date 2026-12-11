/** Accepts "ABCD-EFGH", "abcdefgh" or a whole invitation link pasted into the code field. */
export function parseJoinInput(raw: string): { kind: 'code' | 'token'; value: string } | null {
  const text = raw.trim()
  const fromLink = /\/join\/([A-Za-z0-9_-]{20,})/.exec(text)
  if (fromLink?.[1]) return { kind: 'token', value: fromLink[1] }
  const code = text.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
  return code.length === 8 ? { kind: 'code', value: code } : null
}
