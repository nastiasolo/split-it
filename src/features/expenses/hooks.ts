import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { tripKeys } from '@/features/trips/hooks'
import { todayIso } from '@/lib/dates'
import { fetchExchangeRate } from '@/lib/fx/frankfurter'
import {
  createExpense,
  deleteExpense,
  fetchExpense,
  fetchExpenseHistory,
  updateExpense,
  type ExpenseInput,
} from './api'
import type { AutoRate } from './form'

export const expenseKeys = {
  detail: (expenseId: string) => ['expenses', expenseId] as const,
  history: (expenseId: string) => ['expenses', expenseId, 'history'] as const,
  rate: (from: string, to: string, date: string) => ['fx', from, to, date] as const,
}

/** One expense (including deleted ones) for the details page. */
export function useExpense(tripId: string, expenseId: string) {
  return useQuery({ queryKey: expenseKeys.detail(expenseId), queryFn: () => fetchExpense(tripId, expenseId) })
}

export function useExpenseHistory(expenseId: string) {
  return useQuery({ queryKey: expenseKeys.history(expenseId), queryFn: () => fetchExpenseHistory(expenseId) })
}

/**
 * The automatic exchange rate for a currency and date. Historical rates don't change,
 * so they're cached for the session; failures aren't retried (manual entry is offered).
 */
export function useAutoRate(from: string, to: string, date: string, enabled: boolean): AutoRate {
  const today = todayIso()
  const query = useQuery({
    queryKey: expenseKeys.rate(from, to, date > today ? 'latest' : date),
    queryFn: ({ signal }) => fetchExchangeRate(from, to, date, today, signal),
    enabled: enabled && from !== to && /^\d{4}-\d{2}-\d{2}$/.test(date),
    staleTime: Infinity,
    gcTime: 60 * 60 * 1000,
    retry: false,
  })
  if (!enabled || from === to) return { status: 'not_needed' }
  if (query.data) return { status: 'ready', ...query.data }
  if (query.error) return { status: 'error', message: query.error.message }
  return { status: 'loading' }
}

/** Everything that shows trip money must refresh after an expense changes. */
function useRefreshTrip(tripId: string) {
  const queryClient = useQueryClient()
  return (expenseId?: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: tripKeys.detail(tripId) }),
      queryClient.invalidateQueries({ queryKey: tripKeys.list }),
      expenseId ? queryClient.invalidateQueries({ queryKey: ['expenses', expenseId] }) : null,
    ])
}

export function useCreateExpense(tripId: string) {
  const refresh = useRefreshTrip(tripId)
  return useMutation({
    mutationFn: (input: ExpenseInput) => createExpense(tripId, input),
    onSuccess: () => refresh(),
  })
}

export function useUpdateExpense(tripId: string, expenseId: string) {
  const refresh = useRefreshTrip(tripId)
  return useMutation({
    mutationFn: ({ version, input }: { version: number; input: ExpenseInput }) => updateExpense(expenseId, version, input),
    onSuccess: () => refresh(expenseId),
  })
}

export function useDeleteExpense(tripId: string, expenseId: string) {
  const refresh = useRefreshTrip(tripId)
  return useMutation({
    mutationFn: (version: number) => deleteExpense(expenseId, version),
    onSuccess: () => refresh(expenseId),
  })
}
