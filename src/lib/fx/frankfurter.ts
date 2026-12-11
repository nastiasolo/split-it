/**
 * Exchange rates from the Frankfurter API (https://frankfurter.dev): free, no API key,
 * CORS enabled, so it's called straight from the browser. The rate is only a suggestion —
 * people can always type their own — so nothing secret or trusted happens here.
 *
 * The API returns the rate as a JSON number. JSON.parse would turn it into a float, so the
 * rate is read from the raw response text and converted exactly (rateFromDecimalLiteral).
 */
import { AppError } from '@/lib/errors'
import { rateFromDecimalLiteral } from '@/lib/money'

const API = 'https://api.frankfurter.dev/v2'

export interface ExchangeRate {
  /** Base units per 1 unit of `from`, normalised to 10 decimals. */
  rate: string
  /** The date the rate is for, as reported by the API. */
  rateDate: string
}

export class RateUnavailableError extends AppError {
  constructor(message: string, options?: { cause?: unknown }) {
    super('network', message, options)
  }
}

/** Parses a Frankfurter /rate response body. Exported for tests. */
export function parseRateResponse(body: string): ExchangeRate {
  const rateLiteral = /"rate"\s*:\s*([0-9.eE+-]+)/.exec(body)?.[1]
  const rateDate = /"date"\s*:\s*"(\d{4}-\d{2}-\d{2})"/.exec(body)?.[1]
  const rate = rateLiteral ? rateFromDecimalLiteral(rateLiteral) : null
  if (!rate || !rateDate) throw new RateUnavailableError('The exchange rate service sent an unexpected answer.')
  return { rate: rate.normalized, rateDate }
}

/**
 * The rate for `date` (the API carries the last known rate over weekends and holidays).
 * Future dates aren't known yet, so they use the latest rate; check `rateDate` to see which day it is.
 */
export async function fetchExchangeRate(
  from: string,
  to: string,
  date: string,
  today: string,
  signal?: AbortSignal,
): Promise<ExchangeRate> {
  const query = date <= today ? `?date=${encodeURIComponent(date)}` : ''
  let response: Response
  try {
    response = await fetch(`${API}/rate/${encodeURIComponent(from)}/${encodeURIComponent(to)}${query}`, { signal })
  } catch (cause) {
    if (signal?.aborted) throw cause
    throw new RateUnavailableError("Couldn't reach the exchange rate service. Enter the rate yourself.", { cause })
  }
  if (!response.ok) {
    throw new RateUnavailableError(
      response.status === 404 || response.status === 422
        ? `No exchange rate is available for ${from} → ${to}. Enter the rate yourself.`
        : "The exchange rate service isn't available right now. Enter the rate yourself.",
    )
  }
  return parseRateResponse(await response.text())
}
