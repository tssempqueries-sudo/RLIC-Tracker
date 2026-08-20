// Client-side mirror of the Postgres status functions (used for instant UI feedback,
// e.g. bulk-upload preview, before the row is saved and the DB view recomputes it).

export function calcExpiryStatus(expDate, dueDays) {
  if (!expDate) return 'No expiry date'
  const exp = new Date(expDate)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const daysLeft = Math.round((exp - today) / 86400000)

  if (daysLeft < 0) return 'Expired'
  if (daysLeft < dueDays) return `Due for Expiry - ${daysLeft} days`
  return 'Valid'
}

export function calcVacationStatus(dueDate, dueMonths) {
  if (!dueDate) return 'No vacation date'
  const due = new Date(dueDate)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const daysDiff = Math.round((due - today) / 86400000)
  const threshold = new Date(today)
  threshold.setMonth(threshold.getMonth() + dueMonths)

  if (daysDiff < 0) return `Due for vacation - ${Math.abs(daysDiff)} days past`
  if (due <= threshold) return `Due for vacation - ${daysDiff} days`
  return 'Not due'
}

export function calcMoiStatus(manual, expDate, dueDays) {
  if (manual) return manual
  return calcExpiryStatus(expDate, dueDays)
}

// Maps any status string to a semantic bucket for coloring
export function statusBucket(status) {
  if (!status) return 'none'
  const s = status.toLowerCase()
  if (s.startsWith('expired')) return 'expired'
  if (s.includes('due for') || s.includes('fail') || s.includes('waiting')) return 'due'
  if (s === 'valid' || s === 'not due' || s === 'active') return 'valid'
  return 'none'
}

export const STATUS_COLORS = {
  valid: { bg: 'bg-status-valid/15', text: 'text-status-valid', dot: 'bg-status-valid' },
  due: { bg: 'bg-status-due/15', text: 'text-status-due', dot: 'bg-status-due' },
  expired: { bg: 'bg-status-expired/15', text: 'text-status-expired', dot: 'bg-status-expired' },
  none: { bg: 'bg-status-none/15', text: 'text-status-none', dot: 'bg-status-none' },
}

export const MOI_MANUAL_OPTIONS = [
  'Waiting For MOI Exam Schedule',
  'Waiting MOI Training Schedule',
  'MOI MEDICAL (RESULT WAITING)',
  'MOI EXAM- Fail',
  'MOI Medical - Fail',
]

// Parses many common date formats (incl. Excel serials and "01-Mar-27") into 'YYYY-MM-DD'
export function normalizeDate(value) {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'number') {
    // Excel serial date (days since 1899-12-30)
    const d = new Date(Math.round((value - 25569) * 86400 * 1000))
    return d.toISOString().slice(0, 10)
  }
  const str = String(value).trim()
  if (!str) return null

  // Already ISO
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str

  // DD-MMM-YY or DD-MMM-YYYY, e.g. 01-Mar-27
  const monthMap = {
    jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
  }
  const m = str.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{2,4})$/)
  if (m) {
    const [, dd, mon, yy] = m
    const month = monthMap[mon.toLowerCase()]
    if (month) {
      const year = yy.length === 2 ? (Number(yy) < 50 ? `20${yy}` : `19${yy}`) : yy
      return `${year}-${month}-${dd.padStart(2, '0')}`
    }
  }

  const parsed = new Date(str)
  if (!isNaN(parsed)) return parsed.toISOString().slice(0, 10)
  return null
}
