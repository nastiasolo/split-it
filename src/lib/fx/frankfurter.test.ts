import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchExchangeRate, parseRateResponse } from './frankfurter'

afterEach(() => vi.unstubAllGlobals())

describe('parseRateResponse', () => {
  it('reads the rate exactly from the raw JSON text (real API responses)', () => {
    expect(parseRateResponse('{"date":"2026-12-05","base":"THB","quote":"DKK","rate":0.20328}')).toEqual({
      rate: '0.2032800000',
      rateDate: '2026-12-05',
    })
    expect(parseRateResponse('{"date":"2026-12-11","base":"EUR","quote":"EUR","rate":1.0}').rate).toBe('1.0000000000')
    expect(parseRateResponse('{"date":"2026-12-11","base":"IDR","quote":"KWD","rate":0.000016948}').rate).toBe('0.0000169480')
  })

  it('handles exponent notation and rounds to 10 decimals half up', () => {
    expect(parseRateResponse('{"date":"2026-12-11","rate":1.6948e-5}').rate).toBe('0.0000169480')
    expect(parseRateResponse('{"date":"2026-12-11","rate":0.123456789049}').rate).toBe('0.1234567890')
    expect(parseRateResponse('{"date":"2026-12-11","rate":0.12345678905}').rate).toBe('0.1234567891')
    expect(parseRateResponse('{"date":"2026-12-11","rate":2.5E+3}').rate).toBe('2500.0000000000')
  })

  it.each([
    '{"status":422,"message":"invalid currency: XXX"}',
    '{"date":"2026-12-11","rate":0}',
    '{"date":"2026-12-11","rate":1e-12}',
    '{"rate":0.2}',
    'not json',
  ])('rejects unusable answers: %s', (body) => {
    expect(() => parseRateResponse(body)).toThrow(/unexpected answer/)
  })
})

describe('fetchExchangeRate', () => {
  it('asks for the expense date, or the latest rate for future dates', async () => {
    const fetchMock = vi.fn(async () => new Response('{"date":"2026-12-11","rate":0.2}'))
    vi.stubGlobal('fetch', fetchMock)
    await fetchExchangeRate('THB', 'DKK', '2026-12-01', '2026-12-11')
    await fetchExchangeRate('THB', 'DKK', '2027-01-15', '2026-12-11')
    expect(fetchMock.mock.calls.map((c) => (c as unknown[])[0])).toEqual([
      'https://api.frankfurter.dev/v2/rate/THB/DKK?date=2026-12-01',
      'https://api.frankfurter.dev/v2/rate/THB/DKK',
    ])
  })

  it('explains failures so the person can enter the rate themselves', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"status":422}', { status: 422 })))
    await expect(fetchExchangeRate('XAF', 'DKK', '2026-12-01', '2026-12-11')).rejects.toThrow(
      'No exchange rate is available for XAF → DKK. Enter the rate yourself.',
    )
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    await expect(fetchExchangeRate('THB', 'DKK', '2026-12-01', '2026-12-11')).rejects.toThrow(/Couldn't reach/)
  })
})
