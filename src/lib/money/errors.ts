/** Invalid financial input. `message` is user-facing English. */
export class MoneyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MoneyError'
  }
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string }
