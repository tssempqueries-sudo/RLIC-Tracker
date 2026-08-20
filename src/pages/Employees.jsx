import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useEmployees, applyFilters } from '../hooks/useEmployees'
import FilterBar from '../components/FilterBar'
import StatusBadge from '../components/StatusBadge'

export default function Employees() {
  const { rows, loading } = useEmployees()
  const [searchParams] = useSearchParams()
  const [filters, setFilters] = useState({
    docType: searchParams.get('docType') || '',
    bucket: searchParams.get('bucket') || '',
  })
  const navigate = useNavigate()

  useEffect(() => {
    setFilters((f) => ({
      ...f,
      docType: searchParams.get('docType') || '',
      bucket: searchParams.get('bucket') || '',
    }))
  }, [searchParams])

  const locations = useMemo(
    () => [...new Set(rows.map((r) => r.location_code).filter(Boolean))].sort(),
    [rows]
  )
  const positions = useMemo(
    () => [...new Set(rows.map((r) => r.position).filter(Boolean))].sort(),
    [rows]
  )

  const filtered = useMemo(() => applyFilters(rows, filters), [rows, filters])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Employees</h1>
          <p className="text-sm text-slate-500">{filtered.length} of {rows.length} shown</p>
        </div>
        <button
          onClick={() => navigate('/employees/new')}
          className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
        >
          + Add Employee
        </button>
      </div>

      <FilterBar locations={locations} positions={positions} filters={filters} onChange={setFilters} />

      <div className="card overflow-x-auto">
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Loading…</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-ink-800 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">Badge#</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Position</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">QID</th>
                <th className="px-4 py-3">Passport</th>
                <th className="px-4 py-3">RLIC</th>
                <th className="px-4 py-3">MOI</th>
                <th className="px-4 py-3">Vacation</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => navigate(`/employees/${r.id}`)}
                  className="cursor-pointer border-b border-ink-800/60 hover:bg-ink-800/50"
                >
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">{r.badge_no}</td>
                  <td className="px-4 py-3 font-medium">{r.name}</td>
                  <td className="px-4 py-3 text-slate-400">{r.position}</td>
                  <td className="px-4 py-3 text-slate-400">{r.location_code}</td>
                  <td className="px-4 py-3"><StatusBadge status={r.qid_status} compact /></td>
                  <td className="px-4 py-3"><StatusBadge status={r.passport_status} compact /></td>
                  <td className="px-4 py-3"><StatusBadge status={r.rlic_status} compact /></td>
                  <td className="px-4 py-3"><StatusBadge status={r.moi_status} compact /></td>
                  <td className="px-4 py-3"><StatusBadge status={r.due_vacation_status} compact /></td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    No employees match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
