alter table public.hours
add column if not exists last_contacted_at timestamptz;
