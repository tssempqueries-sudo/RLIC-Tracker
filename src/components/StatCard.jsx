export default function StatCard({ label, value, tone = 'default', onClick, active }) {
  const tones = {
    default: 'text-slate-100',
    expired: 'text-status-expired',
    due: 'text-status-due',
    valid: 'text-status-valid',
  }
  return (
    <button
      onClick={onClick}
      className={`card flex flex-col items-start gap-1 px-5 py-4 text-left transition-all hover:border-ink-600 ${
        active ? 'ring-2 ring-brand-500' : ''
      }`}
    >
      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</span>
      <span className={`text-2xl font-bold ${tones[tone]}`}>{value}</span>
    </button>
  )
}
