import { Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function RequireAuth({ children }) {
  const { session, admin, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-ink-950 text-sm text-slate-500">
        Loading…
      </div>
    )
  }

  if (!session) return <Navigate to="/login" replace />

  if (!admin) {
    return (
      <div className="flex h-screen items-center justify-center bg-ink-950 px-6 text-center text-sm text-slate-400">
        Your account isn't authorized as an admin yet. Ask a super admin to add your email to the
        admins table.
      </div>
    )
  }

  return children
}
