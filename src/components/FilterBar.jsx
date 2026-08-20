export default function FilterBar({
  locations = [],
  positions = [],
  filters,
  onChange,
  showSearch = true,
}) {
  const set = (key, value) => onChange({ ...filters, [key]: value })

  return (
    <div className="card flex flex-wrap items-center gap-3 px-4 py-3">
      {showSearch && (
        <input
          placeholder="Search name or badge #..."
          value={filters.search || ''}
          onChange={(e) => set('search', e.target.value)}
          className="min-w-[220px] flex-1 px-3 py-2 text-sm"
        />
      )}
      <select
        value={filters.location || ''}
        onChange={(e) => set('location', e.target.value)}
        className="px-3 py-2 text-sm"
      >
        <option value="">All locations</option>
        {locations.map((l) => (
          <option key={l} value={l}>
            {l}
          </option>
        ))}
      </select>
      <select
        value={filters.position || ''}
        onChange={(e) => set('position', e.target.value)}
        className="px-3 py-2 text-sm"
      >
        <option value="">All positions</option>
        {positions.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </select>
      <select
        value={filters.docType || ''}
        onChange={(e) => set('docType', e.target.value)}
        className="px-3 py-2 text-sm"
      >
        <option value="">All documents</option>
        <option value="qid">QID</option>
        <option value="passport">Passport</option>
        <option value="rlic">RLIC Pass</option>
        <option value="moi">MOI</option>
        <option value="vacation">Vacation</option>
      </select>
      <select
        value={filters.bucket || ''}
        onChange={(e) => set('bucket', e.target.value)}
        className="px-3 py-2 text-sm"
      >
        <option value="">Any status</option>
        <option value="expired">Expired</option>
        <option value="due">Due for expiry</option>
        <option value="valid">Valid</option>
      </select>
      {(filters.search || filters.location || filters.position || filters.docType || filters.bucket) && (
        <button
          onClick={() => onChange({})}
          className="rounded-lg border border-ink-700 px-3 py-2 text-xs font-medium text-slate-400 hover:bg-ink-800"
        >
          Clear filters
        </button>
      )}
    </div>
  )
}
