import { useState } from 'react'
import * as XLSX from 'xlsx'
import { useEmployees } from '../hooks/useEmployees'
import { calcExpiryStatus, calcVacationStatus, calcMoiStatus, statusBucket } from '../lib/status'

const DOC_TYPES = [
  { key: 'qid', label: 'QID', numField: 'qid_number', expField: 'qid_exp' },
  { key: 'passport', label: 'Passport', numField: 'passport_number', expField: 'passport_exp' },
  { key: 'rlic', label: 'RLIC Pass', numField: null, expField: 'rlic_exp' },
  { key: 'moi', label: 'MOI', numField: null, expField: 'moi_exp' },
]

const REPORT_COLUMNS = [
  'badge_no', 'name', 'position', 'location_code', 'location',
  'qid_number', 'qid_exp', 'passport_number', 'passport_exp',
  'rlic_exp', 'moi_exp', 'due_vacation',
]

function downloadRows(rows, filename) {
  const ws = XLSX.utils.json_to_sheet(rows)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Report')
  XLSX.writeFile(wb, filename)
}

export default function Reports() {
  const { rows } = useEmployees()
  const [dueDays, setDueDays] = useState(30)

  const exportExpired = (doc) => {
    const filtered = rows.filter((r) => calcExpiryStatus(r[doc.expField], dueDays) === 'Expired')
    const data = filtered.map((r) => pick(r))
    downloadRows(data, `Expired_${doc.label.replace(/\s/g, '_')}_${today()}.xlsx`)
  }

  const exportDue = (doc) => {
    const filtered = rows.filter((r) => statusBucket(calcExpiryStatus(r[doc.expField], dueDays)) === 'due')
    const data = filtered.map((r) => pick(r))
    downloadRows(data, `Due_${doc.label.replace(/\s/g, '_')}_${dueDays}days_${today()}.xlsx`)
  }

  const exportAllDue = () => {
    const data = rows
      .filter((r) =>
        DOC_TYPES.some((doc) => statusBucket(calcExpiryStatus(r[doc.expField], dueDays)) === 'due')
      )
      .map((r) => ({
        ...pick(r),
        qid_status: calcExpiryStatus(r.qid_exp, dueDays),
        passport_status: calcExpiryStatus(r.passport_exp, dueDays),
        rlic_status: calcExpiryStatus(r.rlic_exp, dueDays),
        moi_status: calcMoiStatus(r.moi_manual_status, r.moi_exp, dueDays),
      }))
    downloadRows(data, `Due_For_Expiry_All_${dueDays}days_${today()}.xlsx`)
  }

  const exportVacation = () => {
    const data = rows
      .filter((r) => statusBucket(calcVacationStatus(r.due_vacation, 2)) === 'due')
      .map((r) => pick(r))
    downloadRows(data, `Due_Vacation_${today()}.xlsx`)
  }

  const exportFullList = () => {
    downloadRows(rows.map((r) => pick(r, true)), `Full_Employee_List_${today()}.xlsx`)
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-bold">Reports</h1>
        <p className="text-sm text-slate-500">Download compliance reports as Excel files.</p>
      </div>

      <div className="card flex items-center gap-3 px-5 py-4">
        <label className="text-sm font-medium text-slate-300">"Due for expiry" threshold:</label>
        <input
          type="number"
          min="1"
          value={dueDays}
          onChange={(e) => setDueDays(Number(e.target.value) || 30)}
          className="w-20 px-3 py-1.5 text-sm"
        />
        <span className="text-sm text-slate-500">days</span>
      </div>

      <div className="card px-5 py-5">
        <h2 className="mb-3 text-sm font-semibold">Expired Documents</h2>
        <div className="flex flex-wrap gap-2">
          {DOC_TYPES.map((doc) => (
            <ReportButton key={doc.key} label={`Expired ${doc.label}`} onClick={() => exportExpired(doc)} />
          ))}
        </div>
      </div>

      <div className="card px-5 py-5">
        <h2 className="mb-3 text-sm font-semibold">Due for Expiry (within {dueDays} days)</h2>
        <div className="flex flex-wrap gap-2">
          {DOC_TYPES.map((doc) => (
            <ReportButton key={doc.key} label={`Due ${doc.label}`} onClick={() => exportDue(doc)} />
          ))}
          <ReportButton label="All documents combined" onClick={exportAllDue} primary />
        </div>
      </div>

      <div className="card px-5 py-5">
        <h2 className="mb-3 text-sm font-semibold">Other</h2>
        <div className="flex flex-wrap gap-2">
          <ReportButton label="Due for Vacation" onClick={exportVacation} />
          <ReportButton label="Full Employee List" onClick={exportFullList} />
        </div>
      </div>
    </div>
  )
}

function pick(r, all = false) {
  const cols = all ? [...REPORT_COLUMNS, 'gender', 'nationality', 'age', 'emp_status'] : REPORT_COLUMNS
  const out = {}
  for (const c of cols) out[c] = r[c]
  return out
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

function ReportButton({ label, onClick, primary }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-lg px-4 py-2 text-sm font-medium ${
        primary
          ? 'bg-brand-500 text-white hover:bg-brand-600'
          : 'border border-ink-700 text-slate-300 hover:bg-ink-800'
      }`}
    >
      ⬇ {label}
    </button>
  )
}
