import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { OfflineBanner } from '@/features/pwa/OfflineBanner'
import { UpdatePrompt } from '@/features/pwa/UpdatePrompt'
import { queryClient } from './queryClient'
import { router } from './router'
import { ThemeProvider } from './theme/ThemeProvider'

export function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <OfflineBanner />
          <RouterProvider router={router} />
          <UpdatePrompt />
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
