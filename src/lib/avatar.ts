/** Avatar helpers: stable colour per user and initials. */
const FILLS = ['bg-lime', 'bg-violet', 'bg-pink', 'bg-sky', 'bg-peach'] as const

/** Stable colour per user, so the same person always looks the same everywhere. */
export function avatarFill(id: string): string {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return FILLS[hash % FILLS.length] ?? 'bg-lime'
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const first = parts[0]?.[0] ?? '?'
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}
