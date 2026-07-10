-- ============================================================================
--  Our Space — v2 → v3 migration
--  Run this ONCE in the Supabase SQL Editor of your EXISTING project to add the
--  v3 features: custom shopping units (a manageable dropdown for quantities).
--
--  Everything else in v3 (calendar date ranges, editable shopping items,
--  delete confirmations, and image cropping) needs no database changes.
--
--  This only ADDS things — your existing data is untouched. Safe to run again.
-- ============================================================================

-- ---- Shopping: user-created units (pcs, g, kg, HUF, …) ---------------------
create table if not exists public.shopping_units (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  created_by uuid references auth.users (id) default auth.uid(),
  created_at timestamptz not null default now()
);

alter table public.shopping_items
  add column if not exists unit_id uuid
  references public.shopping_units (id) on delete set null;

-- ---- Row Level Security for the new table ----------------------------------
alter table public.shopping_units enable row level security;
grant select, insert, update, delete on public.shopping_units to authenticated;
drop policy if exists "shared_all" on public.shopping_units;
create policy "shared_all" on public.shopping_units
  for all to authenticated using (true) with check (true);

-- ---- Realtime for the new table --------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'shopping_units'
  ) then
    alter publication supabase_realtime add table public.shopping_units;
  end if;
end $$;

-- Done 🎉  Your live site is ready for the v3 features.
