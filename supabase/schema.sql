-- ============================================================================
-- BBM PKS Operations Dashboard — Supabase schema
-- ----------------------------------------------------------------------------
-- The dashboard stores its full operational dataset as a single JSON document
-- (all collections: deliveries, factoryTransactions, overloadingRecords,
-- containers, expeditions, pudTransactions, master data, settings).
-- This keeps the client-side calculation logic unchanged while giving the
-- app a cloud source of truth.
--
-- Run this in the Supabase SQL Editor (Dashboard → SQL Editor → New query).
-- ============================================================================

create table if not exists public.datasets (
  id          text primary key,
  name        text not null default 'BBM PKS Operations',
  data        jsonb not null,
  updated_at  timestamptz not null default now(),
  updated_by  uuid default auth.uid()
);

comment on table public.datasets is 'Full BBM PKS Operations dataset (JSON document per workspace).';

-- Keep updated_at fresh on every write.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  new.updated_by = auth.uid();
  return new;
end;
$$;

drop trigger if exists datasets_set_updated_at on public.datasets;
create trigger datasets_set_updated_at
  before update on public.datasets
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security: authenticated users only (login required).
-- ---------------------------------------------------------------------------
alter table public.datasets enable row level security;

drop policy if exists "datasets read (authenticated)" on public.datasets;
create policy "datasets read (authenticated)"
  on public.datasets for select
  to authenticated
  using (true);

drop policy if exists "datasets insert (authenticated)" on public.datasets;
create policy "datasets insert (authenticated)"
  on public.datasets for insert
  to authenticated
  with check (true);

drop policy if exists "datasets update (authenticated)" on public.datasets;
create policy "datasets update (authenticated)"
  on public.datasets for update
  to authenticated
  using (true)
  with check (true);

-- The single workspace row the app reads/writes.
insert into public.datasets (id, name, data)
values ('primary', 'BBM PKS Operations', '{}'::jsonb)
on conflict (id) do nothing;