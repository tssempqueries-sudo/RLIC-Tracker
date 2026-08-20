import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { useEmployees, applyFilters } from '../hooks/useEmployees'
import FilterBar from '../components/FilterBar'
import StatCard from '../components/StatCard'
import { statusBucket } from '../lib/status'

const DOC_FIELDS = [
  { key: 'qid', label: 'QID', field: 'qid_status', expField: 'qid_exp', color: '#3E7BFA' },
  { key: 'passport', label: 'Passport', field: 'passport_status', expField: 'passport_exp', color: '#A855F7' },
  { key: 'rlic', label: 'RLIC Pass', field: 'rlic_status', expField: 'rlic_exp', color: '#F59E0B' },
  { key: 'moi', label: 'MOI', field: 'moi_status', expField: 'moi_exp', color: '#22D3EE' },
]

export default function Dashboard() {
  const { rows, loading } = useEmployees()
  const [filters, setFilters] = useState({})
  const navigate = useNavigate()

  const locations = useMemo(
    () => [...new Set(rows.map((r) => r.location_code).filter(Boolean))].sort(),
    [rows]
  )
  const positions = useMemo(
    () => [...new Set(rows.map((r) => r.position).filter(Boolean))].sort(),
    [rows]
  )

  const filtered = useMemo(() => applyFilters(rows, filters), [rows, filters])

  const counts = useMemo(() => {
    const c = { total: filtered.length }
    for (const doc of DOC_FIELDS) {
      c[`${doc.key}_expired`] = filtered.filter((r) => statusBucket(r[doc.field]) === 'expired').length
      c[`${doc.key}_due`] = filtered.filter((r) => statusBucket(r[doc.field]) === 'due').length
    }
    c.vacation_due = filtered.filter((r) => statusBucket(r.due_vacation_status) === 'due').length
    return c
  }, [filtered])

  // Build 12-month forward timeline: count of upcoming expiries per doc type per month
  const timeline = useMemo(() => {
    const months = []
    const now = new Date()
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1)
      months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        label: d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
      })
    }
    const data = months.map((m) => ({ month: m.label, key: m.key }))

    for (const doc of DOC_FIELDS) {
      for (const row of filtered) {
        const exp = row[doc.expField]
        if (!exp) continue
        const key = exp.slice(0, 7)
        const bucket = data.find((d) => d.key === key)
        if (bucket) bucket[doc.label] = (bucket[doc.label] || 0) + 1
      }
    }
    return data
  }, [filtered])

  const drill = (docType, bucket) => {
    const params = new URLSearchParams()
    if (docType) params.set('docType', docType)
    if (bucket) params.set('bucket', bucket)
    navigate(`/employees?${params.toString()}`)
  }

  if (loading) return <div className="text-slate-500">Loading dashboard…</div>

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold">Dashboard</h1>
        <p className="text-sm text-slate-500">Live document compliance overview</p>
      </div>

      <FilterBar locations={locations} positions={positions} filters={filters} onChange={setFilters} showSearch={false} />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Total Employees" value={counts.total} onClick={() => drill()} />
        {DOC_FIELDS.map((doc) => (
          <StatCard
            key={doc.key}
            label={`Expired ${doc.label}`}
            value={counts[`${doc.key}_expired`]}
            tone="expired"
            onClick={() => drill(doc.key, 'expired')}
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Due Vacation" value={counts.vacation_due} tone="due" onClick={() => drill('vacation', 'due')} />
        {DOC_FIELDS.map((doc) => (
          <StatCard
            key={doc.key}
            label={`Due ${doc.label}`}
            value={counts[`${doc.key}_due`]}
            tone="due"
            onClick={() => drill(doc.key, 'due')}
          />
        ))}
      </div>

      <div className="card px-5 py-5">
        <h2 className="mb-1 text-sm font-semibold">Upcoming Expiries — Next 12 Months</h2>
        <p className="mb-4 text-xs text-slate-500">Per document type, by expiry month</p>
        <ResponsiveContainer width="100%" height={320}>
          <LineChart data={timeline}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1B2740" />
            <XAxis dataKey="month" stroke="#6B7280" fontSize={12} />
            <YAxis stroke="#6B7280" fontSize={12} allowDecimals={false} />
            <Tooltip
              contentStyle={{ background: '#111A2C', border: '1px solid #27354F', borderRadius: 8, fontSize: 12 }}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            {DOC_FIELDS.map((doc) => (
              <Line
                key={doc.key}
                type="monotone"
                dataKey={doc.label}
                stroke={doc.color}
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
