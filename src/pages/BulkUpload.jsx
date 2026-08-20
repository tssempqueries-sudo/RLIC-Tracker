import { useState } from 'react'
import * as XLSX from 'xlsx'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { useEmployees } from '../hooks/useEmployees'
import { normalizeDate } from '../lib/status'

// Maps your spreadsheet's column headers -> internal field names.
// Add alternate spellings here if your source file headers vary.
const HEADER_MAP = {
  'BADGE#': 'badge_no',
  'BADGE #': 'badge_no',
  'NAME': 'name',
  'STATUS': 'emp_status',
  'GENDER': 'gender',
  'NATIONALITY': 'nationality',
  'AGE': 'age',
  'QID NUMBER': 'qid_number',
  'QID EXP.': 'qid_exp',
  'QID EXP': 'qid_exp',
  'PASSPORT NUMBER': 'passport_number',
  'PASSPORT EXP.': 'passport_exp',
  'PASSPORT EXP': 'passport_exp',
  'POSITION': 'position',
  'LOCATION CODE': 'location_code',
  'LOCATION': 'location',
  'DUE VACATION': 'due_vacation',
  'MOI STATUS': 'moi_manual_status',
  'MOI EXPIRY DATE': 'moi_exp',
  'RLIC PASS EXPIRTY DATE': 'rlic_exp',
  'RLIC PASS EXPIRY DATE': 'rlic_exp',
}

const DATE_FIELDS = ['qid_exp', 'passport_exp', 'due_vacation', 'moi_exp', 'rlic_exp']
// Columns that are FORMULA-DERIVED in your spreadsheet (status columns) — ignored on import,
// since the app recalculates these live from the expiry dates.
const IGNORED_HEADERS = ['QID STATUS', 'PASSPORT STATUS', 'DUE VACATION STATUS', 'RLIC PASS STATUS'];

export default function BulkUpload() {
  const { admin } = useAuth()
  const { rows: existing, refresh } = useEmployees()
  const [parsed, setParsed] = useState(null) // { newRows, updateRows, skippedHeaders }
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState(null)

  const handleFile = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setResult(null)

    const buf = await file.arrayBuffer()
    const wb = XLSX.read(buf, { cellDates: false })
    const ws = wb.Sheets[wb.SheetNames[0]]
    const raw = XLSX.utils.sheet_to_json(ws, { defval: '' })

    const existingBadges = new Map(existing.map((r) => [String(r.badge_no).trim(), r]))
    const newRows = []
    const updateRows = []
    const unmapped = new Set()

    for (const rawRow of raw) {
      const row = {}
      for (const [header, value] of Object.entries(rawRow)) {
        const key = header.trim().toUpperCase()
        if (IGNORED_HEADERS.includes(key)) continue
        const field = HEADER_MAP[key]
        if (!field) {
          unmapped.add(header)
          continue
        }
        row[field] = DATE_FIELDS.includes(field) ? normalizeDate(value) : String(value).trim()
      }
      if (!row.badge_no) continue
      row.badge_no = String(row.badge_no).trim()

      if (existingBadges.has(row.badge_no)) updateRows.push(row)
      else newRows.push(row)
    }

    setParsed({ newRows, updateRows, unmapped: [...unmapped] })
  }

  const confirmImport = async () => {
    if (!parsed) return
    setImporting(true)
    const all = [...parsed.newRows, ...parsed.updateRows]
    let ok = 0
    let failed = 0
    for (const row of all) {
      const { error } = await supabase.rpc('upsert_employee', {
        p: row,
        p_admin_id: admin.id,
        p_source: 'bulk_upload',
      })
      if (error) failed++
      else ok++
    }
    setImporting(false)
    setResult({ ok, failed })
    setParsed(null)
    refresh()
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-bold">Bulk Upload</h1>
        <p className="text-sm text-slate-500">
          Upload an .xlsx or .csv file with the standard columns. New badge numbers are added; existing
          badge numbers are matched and only the fields present in the file are updated — the rest of
          that employee's record is left untouched.
        </p>
      </div>

      <div className="card px-6 py-6">
        <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} className="text-sm" />
      </div>

      {parsed && (
        <div className="card space-y-4 px-6 py-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="text-2xl font-bold text-status-valid">{parsed.newRows.length}</div>
              <div className="text-xs text-slate-500">New employees to add</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-brand-500">{parsed.updateRows.length}</div>
              <div className="text-xs text-slate-500">Existing employees to update (merge)</div>
            </div>
          </div>

          {parsed.unmapped.length > 0 && (
            <div className="rounded-lg border border-status-due/30 bg-status-due/10 px-4 py-3 text-xs text-status-due">
              These columns weren't recognized and were ignored: {parsed.unmapped.join(', ')}
            </div>
          )}

          <div className="max-h-64 overflow-y-auto rounded-lg border border-ink-800">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-ink-900">
                <tr className="text-left text-slate-500">
                  <th className="px-3 py-2">Badge#</th>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {parsed.newRows.map((r) => (
                  <tr key={r.badge_no} className="border-t border-ink-800/60">
                    <td className="px-3 py-1.5 font-mono">{r.badge_no}</td>
                    <td className="px-3 py-1.5">{r.name}</td>
                    <td className="px-3 py-1.5 text-status-valid">New</td>
                  </tr>
                ))}
                {parsed.updateRows.map((r) => (
                  <tr key={r.badge_no} className="border-t border-ink-800/60">
                    <td className="px-3 py-1.5 font-mono">{r.badge_no}</td>
                    <td className="px-3 py-1.5">{r.name}</td>
                    <td className="px-3 py-1.5 text-brand-500">Update</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end gap-3">
            <button
              onClick={() => setParsed(null)}
              className="rounded-lg border border-ink-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-ink-800"
            >
              Cancel
            </button>
            <button
              onClick={confirmImport}
              disabled={importing}
              className="rounded-lg bg-brand-500 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-50"
            >
              {importing ? 'Importing…' : `Import ${parsed.newRows.length + parsed.updateRows.length} rows`}
            </button>
          </div>
        </div>
      )}

      {result && (
        <div className="card px-6 py-4 text-sm">
          Import complete: <span className="text-status-valid">{result.ok} succeeded</span>
          {result.failed > 0 && <span className="text-status-expired">, {result.failed} failed</span>}
        </div>
      )}
    </div>
  )
}
