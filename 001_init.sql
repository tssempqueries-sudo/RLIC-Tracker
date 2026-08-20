-- =========================================================
-- EMPLOYEE DOCUMENT TRACKING PORTAL — SUPABASE SCHEMA
-- Run this in Supabase SQL Editor (Project > SQL Editor > New query)
-- =========================================================

create extension if not exists "pgcrypto"; -- for gen_random_uuid()

-- =========================================================
-- 1. ADMINS  (whitelist of who can log in / edit data)
-- =========================================================
create table if not exists admins (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text unique not null,
  full_name   text,
  role        text not null default 'admin' check (role in ('admin','super_admin')),
  created_at  timestamptz not null default now()
);

-- Helper: is the currently logged-in user an admin?
create or replace function is_admin()
returns boolean
language sql stable
as $$
  select exists (select 1 from admins where id = auth.uid());
$$;

-- =========================================================
-- 2. SETTINGS  (configurable thresholds, e.g. "due within 30 days")
-- =========================================================
create table if not exists settings (
  key   text primary key,
  value jsonb not null
);

insert into settings (key, value) values
  ('qid_due_days', '30'),
  ('passport_due_months', '6'),
  ('rlic_due_days', '30'),
  ('moi_due_days', '30'),
  ('vacation_due_months', '2')
on conflict (key) do nothing;

create or replace function get_setting_int(p_key text)
returns int language sql stable as $$
  select (value #>> '{}')::int from settings where key = p_key;
$$;

-- =========================================================
-- 3. LOCATIONS & POSITIONS (lookup tables so filters/slicers stay clean)
-- =========================================================
create table if not exists locations (
  location_code text primary key,
  location_name text not null
);

create table if not exists positions (
  position_name text primary key
);

-- =========================================================
-- 4. EMPLOYEES  (core table)
-- =========================================================
create table if not exists employees (
  id                  uuid primary key default gen_random_uuid(),
  badge_no            text unique not null,
  name                text not null,
  emp_status          text not null default 'Active' check (emp_status in ('Active','Inactive','Terminated','On Leave')),
  gender              text,
  nationality         text,
  date_of_birth       date,                 -- optional; age can be derived, or store age directly
  age                 int,

  qid_number          text,
  qid_exp             date,

  passport_number     text,
  passport_exp        date,

  position            text references positions(position_name),
  location_code       text references locations(location_code),
  location             text,

  due_vacation        date,

  moi_manual_status   text,                 -- e.g. 'Waiting For MOI Exam Schedule', 'MOI EXAM- Fail', etc. NULL = use date-based calc
  moi_exp             date,

  rlic_exp            date,

  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid references admins(id),
  updated_by          uuid references admins(id)
);

create index if not exists idx_employees_badge on employees(badge_no);
create index if not exists idx_employees_location on employees(location_code);
create index if not exists idx_employees_position on employees(position);
create index if not exists idx_employees_status on employees(emp_status);

-- =========================================================
-- 5. HISTORY / AUDIT TRAIL
-- =========================================================
create table if not exists employee_history (
  id            bigint generated always as identity primary key,
  employee_id   uuid references employees(id) on delete cascade,
  changed_by    uuid references admins(id),
  change_source text not null default 'manual', -- 'manual' | 'bulk_upload'
  old_data      jsonb,
  new_data      jsonb,
  changed_at    timestamptz not null default now()
);

-- =========================================================
-- 6. STATUS CALCULATION LOGIC (mirrors your Excel formulas)
-- =========================================================

-- Generic "expiry status" calc: expired / due-for-expiry-with-days / valid / no expiry date
create or replace function calc_expiry_status(p_exp date, p_due_days int)
returns text language plpgsql immutable as $$
declare
  days_left int;
begin
  if p_exp is null then
    return 'No expiry date';
  end if;

  days_left := p_exp - current_date;

  if days_left < 0 then
    return 'Expired';
  elsif days_left < p_due_days then
    return 'Due for Expiry - ' || days_left || ' days';
  else
    return 'Valid';
  end if;
end;
$$;

-- Vacation-specific: "past due" wording when overdue, else "due in X days" / "Not due"
create or replace function calc_vacation_status(p_due date, p_due_months int)
returns text language plpgsql immutable as $$
declare
  days_diff int;
begin
  if p_due is null then
    return 'No vacation date';
  end if;

  days_diff := p_due - current_date;

  if days_diff < 0 then
    return 'Due for vacation - ' || abs(days_diff) || ' days past';
  elsif p_due <= (current_date + (p_due_months || ' months')::interval) then
    return 'Due for vacation - ' || days_diff || ' days';
  else
    return 'Not due';
  end if;
end;
$$;

-- MOI: manual override wins; otherwise date-based like QID/RLIC
create or replace function calc_moi_status(p_manual text, p_exp date, p_due_days int)
returns text language plpgsql immutable as $$
begin
  if p_manual is not null and p_manual <> '' then
    return p_manual;
  end if;
  return calc_expiry_status(p_exp, p_due_days);
end;
$$;

-- =========================================================
-- 7. VIEW — employees with all statuses computed live
--    (Dashboard, employee list, and reports all read from this view)
-- =========================================================
create or replace view v_employees as
select
  e.*,
  calc_expiry_status(e.qid_exp, get_setting_int('qid_due_days'))                                    as qid_status,
  calc_expiry_status(e.passport_exp, get_setting_int('passport_due_months') * 30)                    as passport_status,
  calc_vacation_status(e.due_vacation, get_setting_int('vacation_due_months'))                       as due_vacation_status,
  calc_moi_status(e.moi_manual_status, e.moi_exp, get_setting_int('moi_due_days'))                   as moi_status,
  calc_expiry_status(e.rlic_exp, get_setting_int('rlic_due_days'))                                   as rlic_status
from employees e;

-- =========================================================
-- 8. SAFE UPSERT FUNCTION FOR BULK UPLOAD
--    Only overwrites fields that are non-null in the incoming row.
--    Untouched employees / untouched columns are never blanked out.
-- =========================================================
create or replace function upsert_employee(p jsonb, p_admin_id uuid, p_source text default 'bulk_upload')
returns uuid language plpgsql as $$
declare
  v_id uuid;
  v_old jsonb;
begin
  select id, to_jsonb(e.*) into v_id, v_old
  from employees e where badge_no = p->>'badge_no';

  if v_id is null then
    -- New employee
    insert into employees (
      badge_no, name, emp_status, gender, nationality, age,
      qid_number, qid_exp, passport_number, passport_exp,
      position, location_code, location, due_vacation,
      moi_manual_status, moi_exp, rlic_exp, created_by, updated_by
    ) values (
      p->>'badge_no', p->>'name', coalesce(p->>'emp_status','Active'), p->>'gender', p->>'nationality',
      nullif(p->>'age','')::int,
      p->>'qid_number', nullif(p->>'qid_exp','')::date,
      p->>'passport_number', nullif(p->>'passport_exp','')::date,
      p->>'position', p->>'location_code', p->>'location',
      nullif(p->>'due_vacation','')::date,
      p->>'moi_manual_status', nullif(p->>'moi_exp','')::date,
      nullif(p->>'rlic_exp','')::date,
      p_admin_id, p_admin_id
    ) returning id into v_id;

    insert into employee_history (employee_id, changed_by, change_source, old_data, new_data)
    values (v_id, p_admin_id, p_source, null, p);
  else
    -- Existing employee -> merge (COALESCE keeps old value if new one is null/blank)
    update employees set
      name              = coalesce(nullif(p->>'name',''), name),
      emp_status        = coalesce(nullif(p->>'emp_status',''), emp_status),
      gender            = coalesce(nullif(p->>'gender',''), gender),
      nationality       = coalesce(nullif(p->>'nationality',''), nationality),
      age               = coalesce(nullif(p->>'age','')::int, age),
      qid_number        = coalesce(nullif(p->>'qid_number',''), qid_number),
      qid_exp           = coalesce(nullif(p->>'qid_exp','')::date, qid_exp),
      passport_number   = coalesce(nullif(p->>'passport_number',''), passport_number),
      passport_exp      = coalesce(nullif(p->>'passport_exp','')::date, passport_exp),
      position          = coalesce(nullif(p->>'position',''), position),
      location_code     = coalesce(nullif(p->>'location_code',''), location_code),
      location          = coalesce(nullif(p->>'location',''), location),
      due_vacation      = coalesce(nullif(p->>'due_vacation','')::date, due_vacation),
      moi_manual_status = coalesce(nullif(p->>'moi_manual_status',''), moi_manual_status),
      moi_exp           = coalesce(nullif(p->>'moi_exp','')::date, moi_exp),
      rlic_exp          = coalesce(nullif(p->>'rlic_exp','')::date, rlic_exp),
      updated_by        = p_admin_id,
      updated_at        = now()
    where id = v_id;

    insert into employee_history (employee_id, changed_by, change_source, old_data, new_data)
    values (v_id, p_admin_id, p_source, v_old, p);
  end if;

  return v_id;
end;
$$;

-- =========================================================
-- 9. ROW LEVEL SECURITY — only whitelisted admins may touch data
-- =========================================================
alter table employees enable row level security;
alter table employee_history enable row level security;
alter table admins enable row level security;
alter table settings enable row level security;
alter table locations enable row level security;
alter table positions enable row level security;

create policy "admins can read employees" on employees for select using (is_admin());
create policy "admins can write employees" on employees for insert with check (is_admin());
create policy "admins can update employees" on employees for update using (is_admin());
create policy "admins can delete employees" on employees for delete using (is_admin());

create policy "admins can read history" on employee_history for select using (is_admin());
create policy "admins can insert history" on employee_history for insert with check (is_admin());

create policy "admins can read admins" on admins for select using (is_admin());
create policy "super admins manage admins" on admins for all using (
  exists (select 1 from admins a where a.id = auth.uid() and a.role = 'super_admin')
);

create policy "admins can read settings" on settings for select using (is_admin());
create policy "admins can update settings" on settings for update using (is_admin());

create policy "admins can manage locations" on locations for all using (is_admin());
create policy "admins can manage positions" on positions for all using (is_admin());

-- =========================================================
-- 10. SEED: add yourself as the first super_admin
--    Run this AFTER you sign up via Supabase Auth (email/password or magic link)
--    Replace the email below with yours.
-- =========================================================
-- insert into admins (id, email, full_name, role)
-- select id, email, 'Your Name', 'super_admin' from auth.users where email = 'you@example.com';
