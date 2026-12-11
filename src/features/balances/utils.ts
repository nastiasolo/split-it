import type { MemberBalance } from '@/types/domain'

export const absMinor = (value: bigint): bigint => (value < 0n ? -value : value)

/** Largest absolute net balance — used to scale balance bars. */
export function maxAbsNet(balances: MemberBalance[]): bigint {
  return balances.reduce((max, b) => (absMinor(b.netMinor) > max ? absMinor(b.netMinor) : max), 0n)
}
