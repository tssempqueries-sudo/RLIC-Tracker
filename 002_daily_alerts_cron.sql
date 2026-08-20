-- =========================================================
-- DAILY EMAIL ALERTS — CRON SCHEDULING
-- Run this in Supabase SQL Editor AFTER deploying the `daily-alerts` edge function.
-- =========================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Remove any existing schedule with this name first (safe to re-run)
select cron.unschedule('daily-document-alerts')
where exists (select 1 from cron.job where jobname = 'daily-document-alerts');

-- Runs every day at 06:00 UTC. Adjust the cron expression for your timezone
-- e.g. Qatar is UTC+3, so 06:00 UTC = 09:00 Doha time.
select cron.schedule(
  'daily-document-alerts',
  '0 6 * * *',
  $$
  select net.http_post(
    url     := 'https://wpmkagtagpnueerlemwd.supabase.co/functions/v1/daily-alerts',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', 'irm47cox0nazvyblq9thges1fudp856j'   -- must match the CRON_SECRET you set as a function secret
    ),
    body := '{}'::jsonb
  );
  $$
);

-- To check it's scheduled:
-- select * from cron.job;

-- To see run history / debug failures:
-- select * from cron.job_run_details order by start_time desc limit 10;
