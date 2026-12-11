import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../hooks/use-auth'
import { Spinner } from './ui/Spinner'

export function ProtectedRoute() {
  const { session, loading } = useAuth()
  if (loading) return <div className="center"><Spinner label="Checking your session" /></div>
  return session ? <Outlet /> : <Navigate replace to="/login" />
}
