import type { ReactNode } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { queryClient } from '../lib/query-client'
import { ErrorBoundary } from '../components/ErrorBoundary'
import { AuthProvider } from './AuthProvider'

export function Providers({ children }: { children: ReactNode }) {
  return <ErrorBoundary><QueryClientProvider client={queryClient}><AuthProvider>
    {children}<Toaster position="bottom-right" richColors />
  </AuthProvider></QueryClientProvider></ErrorBoundary>
}
