import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { statusBucket } from '../lib/status'

const DOC_STATUS_FIELD = {
  qid: 'qid_status',
  passport: 'passport_status',
  rlic: 'rlic_status',
  moi: 'moi_status',
  vacation: 'due_vacation_status',
}

export function useEmployees() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    const { data, error } = await supabase.from('v_employees').select('*').order('name')
    if (error) setError(error)
    else setRows(data)
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { rows, loading, error, refresh }
}

// Applies the shared FilterBar filter object to a list of v_employees rows
export function applyFilters(rows, filters = {}) {
  return rows.filter((r) => {
    if (filters.search) {
      const q = filters.search.toLowerCase()
      if (!r.name?.toLowerCase().includes(q) && !r.badge_no?.toLowerCase().includes(q)) return false
    }
    if (filters.location && r.location_code !== filters.location) return false
    if (filters.position && r.position !== filters.position) return false
    if (filters.docType && filters.bucket) {
      const field = DOC_STATUS_FIELD[filters.docType]
      if (statusBucket(r[field]) !== filters.bucket) return false
    } else if (filters.bucket) {
      // No specific doc type chosen -> match if ANY document is in that bucket
      const anyMatch = Object.values(DOC_STATUS_FIELD).some(
        (field) => statusBucket(r[field]) === filters.bucket
      )
      if (!anyMatch) return false
    } else if (filters.docType) {
      // doc type chosen but no bucket -> no-op, just informational for downstream views
    }
    return true
  })
}
