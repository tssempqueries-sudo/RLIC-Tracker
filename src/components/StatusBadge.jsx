import { statusBucket, STATUS_COLORS } from '../lib/status'

export default function StatusBadge({ status, compact = false }) {
  const bucket = statusBucket(status)
  const c = STATUS_COLORS[bucket]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${c.bg} ${c.text}`}
      title={status}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />
      {compact ? bucket : status || '—'}
    </span>
  )
}
