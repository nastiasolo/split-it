/** Comparators for sorting bigint values (Array.sort needs a number). */
export const compareBigint = (a: bigint, b: bigint): number => (a < b ? -1 : a > b ? 1 : 0)
export const compareBigintDesc = (a: bigint, b: bigint): number => compareBigint(b, a)
