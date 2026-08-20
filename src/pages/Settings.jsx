import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

const THRESHOLD_KEYS = [
  { key: 'qid_due_days', label: 'QID — due for expiry within (days)' },
  { key: 'passport_due_months', label: 'Passport — due for expiry within (months)' },
  { key: 'rlic_due_days', label: 'RLIC Pass — due for expiry within (days)' },
  { key: 'moi_due_days', label: 'MOI — due for expiry within (days)' },
  { key: 'vacation_due_months', label: 'Vacation — due within (months)' },
]

export default function Settings() {
  const { admin } = useAuth()
  const [settings, setSettings] = useState({})
  const [admins, setAdmins] = useState([])
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    supabase.from('settings').select('*').then(({ data }) => {
      const map = {}
      data?.forEach((row) => (map[row.key] = row.value))
      setSettings(map)
    })
    supabase.from('admins').select('*').order('created_at').then(({ data }) => setAdmins(data || []))
  }, [])

  const saveThresholds = async () => {
    setSaving(true)
    setSaved(false)
    for (const { key } of THRESHOLD_KEYS) {
      await supabase.from('settings').update({ value: Number(settings[key]) }).eq('key', key)
    }
    setSaving(false)
    setSaved(true)
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-bold">Settings</h1>
        <p className="text-sm text-slate-500">
          Thresholds control when the dashboard and employee list show "Due for Expiry".
        </p>
      </div>

      <div className="card space-y-4 px-6 py-6">
        <h2 className="text-sm font-semibold">Expiry Thresholds</h2>
        {THRESHOLD_KEYS.map(({ key, label }) => (
          <div key={key} className="flex items-center justify-between gap-4">
            <label className="text-sm text-slate-300">{label}</label>
            <input
              type="number"
              min="1"
              value={settings[key] ?? ''}
              onChange={(e) => setSettings((s) => ({ ...s, [key]: e.target.value }))}
              className="w-24 px-3 py-1.5 text-sm"
            />
          </div>
        ))}
        <div className="flex items-center gap-3 border-t border-ink-800 pt-4">
          <button
            onClick={saveThresholds}
            disabled={saving}
            className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save Thresholds'}
          </button>
          {saved && <span className="text-sm text-status-valid">Saved — dashboard updates instantly.</span>}
        </div>
      </div>

      <div className="card px-6 py-6">
        <h2 className="mb-4 text-sm font-semibold">Admins</h2>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase text-slate-500">
              <th className="pb-2">Email</th>
              <th className="pb-2">Role</th>
            </tr>
          </thead>
          <tbody>
            {admins.map((a) => (
              <tr key={a.id} className="border-t border-ink-800/60">
                <td className="py-2">{a.email}</td>
                <td className="py-2 text-slate-400">{a.role}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {admin?.role === 'super_admin' ? (
          <p className="mt-4 text-xs text-slate-500">
            To add an admin: have them sign up in Supabase Auth (or create the user in the Supabase
            dashboard), then insert a row into the <code className="rounded bg-ink-800 px-1">admins</code> table
            with their user id and email.
          </p>
        ) : (
          <p className="mt-4 text-xs text-slate-500">Only super admins can manage the admin list.</p>
        )}
      </div>
    </div>
  )
}
