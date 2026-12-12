import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

afterEach(() => cleanup())

// Screen tests never open real Realtime connections; useRealtime.test.ts tests the hooks themselves.
vi.mock('@/features/realtime/useRealtime', () => ({ useTripRealtime: () => {}, useTripsRealtime: () => {} }))

// jsdom has no matchMedia; default to "light" OS preference in tests.
// (Skipped for the few tests that run in the plain Node environment.)
if (typeof window !== 'undefined') Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
})

// The service-worker registration module only exists inside a Vite build with vite-plugin-pwa.
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], offlineReady: [false, () => {}], updateServiceWorker: async () => {} }),
}))
