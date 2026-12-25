import type { ComponentType } from 'react'
import { createBrowserRouter, type RouteObject } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { LoginPage } from '@/routes/LoginPage'
import { NotFoundPage } from '@/routes/NotFoundPage'
import { RouteErrorPage } from '@/routes/RouteErrorPage'

/**
 * Pages are code-split: each one is downloaded the first time it's visited (and then cached
 * by the service worker), so the first load only contains the shell and the login screen.
 */
function page<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K): Pick<RouteObject, 'lazy'> {
  return { lazy: async () => ({ Component: (await load())[name] }) }
}

/** Shown for the split second while the first lazily-loaded page's code arrives. */
const loading = <div className="min-h-dvh" aria-busy="true" />

export const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage />, errorElement: <RouteErrorPage /> },
  {
    path: '/auth/confirm',
    ...page(() => import('@/routes/AuthConfirmPage'), 'AuthConfirmPage'),
    hydrateFallbackElement: loading,
    errorElement: <RouteErrorPage />,
  },
  {
    path: '/',
    // Everything below requires a session; signed-out visitors go to /login?next=…
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    hydrateFallbackElement: loading,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, ...page(() => import('@/routes/DashboardPage'), 'DashboardPage') },
      { path: 'profile', ...page(() => import('@/routes/ProfilePage'), 'ProfilePage') },
      { path: 'join', ...page(() => import('@/routes/JoinPage'), 'JoinPage') },
      { path: 'join/:token', ...page(() => import('@/routes/JoinPage'), 'JoinPage') },
      { path: 'trips/new', ...page(() => import('@/routes/NewTripPage'), 'NewTripPage') },
      {
        path: 'trips/:tripId',
        ...page(() => import('@/components/layout/TripLayout'), 'TripLayout'),
        children: [
          { index: true, ...page(() => import('@/routes/TripOverviewPage'), 'TripOverviewPage') },
          { path: 'expenses', ...page(() => import('@/routes/ExpensesPage'), 'ExpensesPage') },
          { path: 'expenses/new', ...page(() => import('@/routes/ExpenseFormPage'), 'ExpenseFormPage') },
          { path: 'expenses/:expenseId', ...page(() => import('@/routes/ExpenseDetailsPage'), 'ExpenseDetailsPage') },
          { path: 'expenses/:expenseId/edit', ...page(() => import('@/routes/ExpenseFormPage'), 'ExpenseFormPage') },
          { path: 'balances', ...page(() => import('@/routes/BalancesPage'), 'BalancesPage') },
          { path: 'members', ...page(() => import('@/routes/MembersPage'), 'MembersPage') },
          { path: 'wishlist', ...page(() => import('@/routes/WishlistPage'), 'WishlistPage') },
          { path: 'wishlist/new', ...page(() => import('@/routes/IdeaFormPage'), 'IdeaFormPage') },
          { path: 'wishlist/:ideaId/edit', ...page(() => import('@/routes/IdeaFormPage'), 'IdeaFormPage') },
          { path: 'settings', ...page(() => import('@/routes/TripSettingsPage'), 'TripSettingsPage') },
        ],
      },
      // Eager: RouteErrorPage already bundles it, so a lazy import would gain nothing.
      { path: '*', Component: NotFoundPage },
    ],
  },
]

export const router = createBrowserRouter(routes)
