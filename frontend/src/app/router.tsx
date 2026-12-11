import { lazy, Suspense } from 'react'
import type { ReactNode } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { AppShell } from '../components/AppShell'
import { ProtectedRoute } from '../components/ProtectedRoute'
import { ErrorState } from '../components/ui/ErrorState'
import { Spinner } from '../components/ui/Spinner'

const LoginPage = lazy(() => import('../pages/LoginPage'))
const ProjectsPage = lazy(() => import('../pages/ProjectsPage'))
const ProjectPage = lazy(() => import('../pages/ProjectPage'))
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'))

function load(page: ReactNode) {
  return <Suspense fallback={<div className="center"><Spinner label="Loading page" /></div>}>{page}</Suspense>
}

function routeError() {
  return <main className="center"><ErrorState message="TicketFlow encountered an error."
    retry={() => window.location.reload()} /></main>
}

export const router = createBrowserRouter([
  { path: '/login', element: load(<LoginPage />), errorElement: routeError() },
  {
    element: <ProtectedRoute />,
    errorElement: routeError(),
    children: [{
      element: <AppShell />,
      children: [
        { index: true, element: load(<ProjectsPage />) },
        { path: 'projects/:projectId', element: load(<ProjectPage />) },
        { path: '*', element: load(<NotFoundPage />) },
      ],
    }],
  },
])
