# Employee Document Tracker

React + Supabase portal for tracking employee QID, Passport, RLIC Pass, and MOI status,
with a live dashboard, filterable employee list, editable profiles, bulk upload, and
downloadable compliance reports.

## 1. Set up Supabase (free tier)

1. Create a project at https://supabase.com.
2. Go to **SQL Editor** → paste the contents of `001_init.sql` (in the parent deliverable) → **Run**.
3. Go to **Authentication → Providers** and make sure **Email** is enabled.
4. Go to **Authentication → Users → Add user** and create yourself an account (email + password).
5. Back in **SQL Editor**, run:
   ```sql
   insert into admins (id, email, full_name, role)
   select id, email, 'Your Name', 'super_admin' from auth.users where email = 'you@example.com';
   ```
6. Go to **Project Settings → API** and copy the **Project URL** and **anon public key**.

## 2. Configure the app

```bash
cp .env.example .env
# edit .env and paste your Supabase URL + anon key
```

## 3. Run locally

```bash
npm install
npm run dev
```

## 4. Deploy to Cloudflare Pages (free tier, pages.dev)

**Option A — via GitHub (recommended, gets auto-deploys on every push):**
1. Push this folder to a new GitHub repo.
2. In Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
3. Select the repo. Build settings:
   - Framework preset: **Vite**
   - Build command: `npm run build`
   - Build output directory: `dist`
4. Under **Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Deploy. Your app will be live at `<project-name>.pages.dev`.

**Option B — direct upload (no GitHub):**
```bash
npm run build
npx wrangler pages deploy dist --project-name=employee-doc-tracker
```
(First run will prompt you to log into Cloudflare.) You'll still need to set the two env
vars in the Cloudflare Pages dashboard under **Settings → Environment Variables**, then
redeploy so the build picks them up.

## Adding more admins later

Have the person sign up (or create their user in Supabase Auth), then:
```sql
insert into admins (id, email, full_name, role)
select id, email, 'Their Name', 'admin' from auth.users where email = 'them@example.com';
```

## 5. Daily email alerts (expired + due-within-30-days digest)

Sends one email/day listing every expired document and every document due for expiry, grouped by type (QID/Passport/RLIC/MOI). Uses a Supabase Edge Function + `pg_cron`, and [Resend](https://resend.com) for delivery (free tier: 3,000 emails/month).

**a) Get a Resend API key**
1. Sign up at https://resend.com (free).
2. Add and verify a sending domain under **Domains** (or, to test quickly before verifying a domain, Resend lets you send only to your own account email using their shared test sender — fine for testing, not for a real team digest).
3. Under **API Keys**, create a key.

**b) Deploy the edge function**
```bash
npx supabase login
npx supabase link --project-ref YOUR-PROJECT-REF
npx supabase functions deploy daily-alerts --no-verify-jwt
```

**c) Set the function's secrets**
```bash
npx supabase secrets set RESEND_API_KEY=re_xxxxxxxx
npx supabase secrets set ALERT_FROM="Doc Tracker <alerts@yourdomain.com>"
npx supabase secrets set ALERT_RECIPIENTS="admin1@company.com,admin2@company.com"
npx supabase secrets set CRON_SECRET="$(openssl rand -hex 16)"
```
(`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set automatically — you don't need to add them.)

Keep the `CRON_SECRET` value handy — you'll paste it into the SQL below.

**d) Schedule the daily run**
1. Open `002_daily_alerts_cron.sql`.
2. Replace `YOUR-PROJECT-REF` with your Supabase project ref, and `YOUR_CRON_SECRET` with the value you just generated.
3. Run it in Supabase's SQL Editor. It schedules the function to run daily at 06:00 UTC — adjust the cron expression (`0 6 * * *`) for your timezone (Qatar is UTC+3).

**e) Test it immediately** (don't wait for the cron):
```bash
curl -X POST "https://YOUR-PROJECT-REF.supabase.co/functions/v1/daily-alerts" \
  -H "x-cron-secret: YOUR_CRON_SECRET"
```
Check the response and your inbox. If nothing arrives, check **Edge Functions → daily-alerts → Logs** in the Supabase dashboard.

**Notes**
- The "due within 30 days" cutoff isn't hardcoded — it reuses whatever thresholds you've set on the **Settings** page (same `qid_due_days`, `moi_due_days`, etc. used by the dashboard), so the email and the app always agree.
- If there's nothing expired or due that day, no email is sent (avoids daily noise on a clean roster).
- To change recipients, just re-run `supabase secrets set ALERT_RECIPIENTS="..."`.

## Notes

- Statuses (Valid / Due for Expiry / Expired) are **calculated live** by the database
  (see `v_employees` view in `001_init.sql`), using thresholds you can change any time
  from the **Settings** page — no redeploy needed.
- Bulk upload matches on **Badge#**. New badges are inserted; existing badges are merged
  (only non-blank fields in the file overwrite existing values), so partial re-uploads
  never wipe out data.
- Every manual edit and bulk upload is logged in `employee_history` for audit purposes.
