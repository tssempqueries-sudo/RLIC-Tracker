import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import StatusBadge from '../components/StatusBadge'
import { MOI_MANUAL_OPTIONS } from '../lib/status'

const BLANK = {
  badge_no: '', name: '', emp_status: 'Active', gender: '', nationality: '', age: '',
  qid_number: '', qid_exp: '', passport_number: '', passport_exp: '',
  position: '', location_code: '', location: '', due_vacation: '',
  moi_manual_status: '', moi_exp: '', rlic_exp: '',
}

export default function EmployeeProfile() {
  const { id } = useParams()
  const isNew = id === 'new'
  const navigate = useNavigate()
  const { admin } = useAuth()

  const [live, setLive] = useState(null) // full row from v_employees (with computed statuses)
  const [form, setForm] = useState(BLANK)
  const [loading, setLoading] = useState(!isNew)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (isNew) return
    supabase
      .from('v_employees')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (error) setError(error.message)
        else {
          setLive(data)
          setForm({ ...BLANK, ...data })
        }
        setLoading(false)
      })
  }, [id, isNew])

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setSaved(false)

    const payload = { ...form }
    // convert age to string for the jsonb-based upsert function; empty strings become null server-side
    const { data: newId, error } = await supabase.rpc('upsert_employee', {
      p: payload,
      p_admin_id: admin.id,
      p_source: 'manual',
    })

    setSaving(false)
    if (error) {
      setError(error.message)
      return
    }
    setSaved(true)
    if (isNew) navigate(`/employees/${newId}`)
  }

  if (loading) return <div className="text-slate-500">Loading…</div>

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <button onClick={() => navigate('/employees')} className="mb-2 text-xs text-slate-500 hover:text-slate-300">
            ← Back to employees
          </button>
          <h1 className="text-xl font-bold">{isNew ? 'Add Employee' : form.name}</h1>
          {!isNew && <p className="font-mono text-xs text-slate-500">Badge# {form.badge_no}</p>}
        </div>
      </div>

      {live && (
        <div className="card grid grid-cols-2 gap-4 px-5 py-4 sm:grid-cols-3 md:grid-cols-5">
          <StatusPill label="QID" status={live.qid_status} />
          <StatusPill label="Passport" status={live.passport_status} />
          <StatusPill label="RLIC" status={live.rlic_status} />
          <StatusPill label="MOI" status={live.moi_status} />
          <StatusPill label="Vacation" status={live.due_vacation_status} />
        </div>
      )}

      <form onSubmit={save} className="card space-y-6 px-6 py-6">
        <Section title="Basic Information">
          <Field label="Badge #" required value={form.badge_no} onChange={(v) => set('badge_no', v)} />
          <Field label="Full Name" required value={form.name} onChange={(v) => set('name', v)} />
          <SelectField
            label="Employment Status"
            value={form.emp_status}
            onChange={(v) => set('emp_status', v)}
            options={['Active', 'Inactive', 'Terminated', 'On Leave']}
          />
          <Field label="Gender" value={form.gender} onChange={(v) => set('gender', v)} />
          <Field label="Nationality" value={form.nationality} onChange={(v) => set('nationality', v)} />
          <Field label="Age" type="number" value={form.age} onChange={(v) => set('age', v)} />
          <Field label="Position" value={form.position} onChange={(v) => set('position', v)} />
          <Field label="Location Code" value={form.location_code} onChange={(v) => set('location_code', v)} />
          <Field label="Location" value={form.location} onChange={(v) => set('location', v)} />
        </Section>

        <Section title="QID">
          <Field label="QID Number" value={form.qid_number} onChange={(v) => set('qid_number', v)} />
          <Field label="QID Expiry" type="date" value={form.qid_exp} onChange={(v) => set('qid_exp', v)} />
        </Section>

        <Section title="Passport">
          <Field label="Passport Number" value={form.passport_number} onChange={(v) => set('passport_number', v)} />
          <Field label="Passport Expiry" type="date" value={form.passport_exp} onChange={(v) => set('passport_exp', v)} />
        </Section>

        <Section title="RLIC Pass">
          <Field label="RLIC Expiry" type="date" value={form.rlic_exp} onChange={(v) => set('rlic_exp', v)} />
        </Section>

        <Section title="MOI">
          <SelectField
            label="Manual Status Override"
            value={form.moi_manual_status || ''}
            onChange={(v) => set('moi_manual_status', v)}
            options={['', ...MOI_MANUAL_OPTIONS]}
            emptyLabel="— None (use expiry date) —"
          />
          <Field label="MOI Expiry" type="date" value={form.moi_exp} onChange={(v) => set('moi_exp', v)} />
        </Section>

        <Section title="Vacation">
          <Field label="Due Vacation Date" type="date" value={form.due_vacation} onChange={(v) => set('due_vacation', v)} />
        </Section>

        {error && <div className="text-sm text-status-expired">{error}</div>}
        {saved && <div className="text-sm text-status-valid">Saved.</div>}

        <div className="flex justify-end gap-3 border-t border-ink-800 pt-5">
          <button
            type="button"
            onClick={() => navigate('/employees')}
            className="rounded-lg border border-ink-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-ink-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-brand-500 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {saving ? 'Saving…' : isNew ? 'Add Employee' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  )
}

function StatusPill({ label, status }) {
  return (
    <div>
      <div className="mb-1 text-xs text-slate-500">{label}</div>
      <StatusBadge status={status} />
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div>
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </div>
  )
}

function Field({ label, value, onChange, type = 'text', required = false }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-400">{label}</label>
      <input
        type={type}
        required={required}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 text-sm"
      />
    </div>
  )
}

function SelectField({ label, value, onChange, options, emptyLabel }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-400">{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full px-3 py-2 text-sm">
        {options.map((o) => (
          <option key={o} value={o}>
            {o === '' ? emptyLabel : o}
          </option>
        ))}
      </select>
    </div>
  )
}
