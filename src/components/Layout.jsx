import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

const NAV = [
  { to: '/', label: 'Dashboard', icon: '◧' },
  { to: '/employees', label: 'Employees', icon: '☰' },
  { to: '/upload', label: 'Bulk Upload', icon: '⇧' },
  { to: '/reports', label: 'Reports', icon: '⬇' },
  { to: '/settings', label: 'Settings', icon: '⚙' },
]

export default function Layout() {
  const { admin, signOut } = useAuth()

  return (
    <div className="flex h-screen bg-ink-950 text-slate-100">
      <aside className="flex w-60 shrink-0 flex-col border-r border-ink-800 bg-ink-900">
        <div className="flex items-center gap-2 px-5 py-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 font-bold text-white">
            D
          </div>
          <div>
            <div className="text-sm font-semibold leading-tight">Doc Tracker</div>
            <div className="text-xs text-slate-500 leading-tight">Employee Compliance</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-500/15 text-brand-500'
                    : 'text-slate-400 hover:bg-ink-800 hover:text-slate-200'
                }`
              }
            >
              <span className="w-4 text-center">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-ink-800 px-4 py-4">
          <div className="mb-2 truncate text-xs text-slate-500">{admin?.email}</div>
          <button
            onClick={signOut}
            className="w-full rounded-lg border border-ink-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-ink-800"
          >
            Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1400px] px-8 py-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
