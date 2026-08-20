// Supabase Edge Function: daily-alerts
// Sends a daily email digest of expired documents and documents due for expiry.
// Triggered by a pg_cron job (see 002_daily_alerts_cron.sql) once a day.
//
// Required secrets (set via `supabase secrets set ...`):
//   RESEND_API_KEY      - from https://resend.com
//   ALERT_RECIPIENTS    - comma-separated list of admin emails, e.g. "a@x.com,b@x.com"
//   ALERT_FROM          - verified sender, e.g. "Doc Tracker <alerts@yourdomain.com>"
//   CRON_SECRET         - any random string; must match the header the cron job sends
//
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected automatically by Supabase.

import { createClient } from 'jsr:@supabase/supabase-js@2'

const DOC_TYPES = [
  { key: 'qid', label: 'QID', statusField: 'qid_status', expField: 'qid_exp', numField: 'qid_number' },
  { key: 'passport', label: 'Passport', statusField: 'passport_status', expField: 'passport_exp', numField: 'passport_number' },
  { key: 'rlic', label: 'RLIC Pass', statusField: 'rlic_status', expField: 'rlic_exp', numField: null },
  { key: 'moi', label: 'MOI', statusField: 'moi_status', expField: 'moi_exp', numField: null },
]

function bucket(status) {
  if (!status) return 'none'
  const s = status.toLowerCase()
  if (s.startsWith('expired')) return 'expired'
  if (s.includes('due for') || s.includes('fail') || s.includes('waiting')) return 'due'
  return 'other'
}

function renderTable(title, rows, doc, color) {
  if (rows.length === 0) return ''
  const body = rows
    .map(
      (r) => `
      <tr>
        <td style="padding:6px 10px;border-bottom:1px solid #eee;font-family:monospace;font-size:12px;">${r.badge_no}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #eee;">${r.name}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #eee;">${r.location_code ?? ''}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #eee;">${r[doc.expField] ?? ''}</td>
        <td style="padding:6px 10px;border-bottom:1px solid #eee;color:${color};font-weight:600;">${r[doc.statusField]}</td>
      </tr>`
    )
    .join('')
  return `
    <h3 style="margin:24px 0 8px;font-family:sans-serif;color:#111;">${title} (${rows.length})</h3>
    <table style="width:100%;border-collapse:collapse;font-family:sans-serif;font-size:13px;">
      <thead>
        <tr style="text-align:left;color:#666;font-size:11px;text-transform:uppercase;">
          <th style="padding:6px 10px;">Badge#</th>
          <th style="padding:6px 10px;">Name</th>
          <th style="padding:6px 10px;">Location</th>
          <th style="padding:6px 10px;">Expiry</th>
          <th style="padding:6px 10px;">Status</th>
        </tr>
      </thead>
      <tbody>${body}</tbody>
    </table>`
}

Deno.serve(async (req) => {
  const cronSecret = req.headers.get('x-cron-secret')
  if (cronSecret !== Deno.env.get('CRON_SECRET')) {
    return new Response('Unauthorized', { status: 401 })
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL'),
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  )

  const { data: rows, error } = await supabase.from('v_employees').select('*')
  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 })
  }

  let expiredSections = ''
  let dueSections = ''
  let expiredTotal = 0
  let dueTotal = 0

  for (const doc of DOC_TYPES) {
    const expired = rows.filter((r) => bucket(r[doc.statusField]) === 'expired')
    const due = rows.filter((r) => bucket(r[doc.statusField]) === 'due')
    expiredTotal += expired.length
    dueTotal += due.length
    expiredSections += renderTable(`Expired ${doc.label}`, expired, doc, '#DC2626')
    dueSections += renderTable(`Due for Expiry — ${doc.label}`, due, doc, '#D97706')
  }

  if (expiredTotal === 0 && dueTotal === 0) {
    return new Response(JSON.stringify({ sent: false, reason: 'nothing to report' }), { status: 200 })
  }

  const html = `
    <div style="max-width:700px;margin:0 auto;">
      <h2 style="font-family:sans-serif;color:#111;">Daily Document Compliance Alert</h2>
      <p style="font-family:sans-serif;color:#555;font-size:13px;">
        ${new Date().toDateString()} — ${expiredTotal} expired, ${dueTotal} due for expiry.
      </p>
      ${expiredSections || '<p style="font-family:sans-serif;color:#16A34A;">No expired documents. 🎉</p>'}
      ${dueSections}
    </div>`

  const recipients = (Deno.env.get('ALERT_RECIPIENTS') || '').split(',').map((s) => s.trim()).filter(Boolean)

  const resendResp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${Deno.env.get('RESEND_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: Deno.env.get('ALERT_FROM'),
      to: recipients,
      subject: `Document Alert: ${expiredTotal} expired, ${dueTotal} due for expiry`,
      html,
    }),
  })

  const resendResult = await resendResp.json()

  return new Response(
    JSON.stringify({ sent: resendResp.ok, expiredTotal, dueTotal, resendResult }),
    { status: resendResp.ok ? 200 : 500 }
  )
})
