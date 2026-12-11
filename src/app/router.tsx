import { createBrowserRouter } from 'react-router'
import { AppShell } from '@/components/layout/AppShell'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { AuthConfirmPage } from '@/routes/AuthConfirmPage'
import { TripLayout } from '@/components/layout/TripLayout'
import { BalancesPage } from '@/routes/BalancesPage'
import { DashboardPage } from '@/routes/DashboardPage'
import { ExpenseDetailsPage } from '@/routes/ExpenseDetailsPage'
import { ExpenseFormPage } from '@/routes/ExpenseFormPage'
import { ExpensesPage } from '@/routes/ExpensesPage'
import { JoinPage } from '@/routes/JoinPage'
import { LoginPage } from '@/routes/LoginPage'
import { MembersPage } from '@/routes/MembersPage'
import { NewTripPage } from '@/routes/NewTripPage'
import { NotFoundPage } from '@/routes/NotFoundPage'
import { ProfilePage } from '@/routes/ProfilePage'
import { RouteErrorPage } from '@/routes/RouteErrorPage'
import { TripOverviewPage } from '@/routes/TripOverviewPage'
import { TripSettingsPage } from '@/routes/TripSettingsPage'

export const routes = [
  { path: '/login', element: <LoginPage />, errorElement: <RouteErrorPage /> },
  { path: '/auth/confirm', element: <AuthConfirmPage />, errorElement: <RouteErrorPage /> },
  {
    path: '/',
    // Everything below requires a session; signed-out visitors go to /login?next=…
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'profile', element: <ProfilePage /> },
      { path: 'join', element: <JoinPage /> },
      { path: 'join/:token', element: <JoinPage /> },
      { path: 'trips/new', element: <NewTripPage /> },
      {
        path: 'trips/:tripId',
        element: <TripLayout />,
        children: [
          { index: true, element: <TripOverviewPage /> },
          { path: 'expenses', element: <ExpensesPage /> },
          { path: 'expenses/new', element: <ExpenseFormPage /> },
          { path: 'expenses/:expenseId', element: <ExpenseDetailsPage /> },
          { path: 'expenses/:expenseId/edit', element: <ExpenseFormPage /> },
          { path: 'balances', element: <BalancesPage /> },
          { path: 'members', element: <MembersPage /> },
          { path: 'settings', element: <TripSettingsPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
