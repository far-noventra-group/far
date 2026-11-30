-- Run this once in Supabase -> SQL Editor.
-- 1) Table holding all editable site content as one JSON document
create table if not exists public.site_content (
  id text primary key,
  json jsonb not null,
  updated_at timestamptz default now()
);

alter table public.site_content enable row level security;

-- 2) Anyone can read the public site content
drop policy if exists "public read" on public.site_content;
create policy "public read" on public.site_content for select using (true);

-- 3) Only your admin account can write. Replace PASTE_ADMIN_UID with the UID shown in
--    Authentication -> Users after you create your admin user.
drop policy if exists "admin insert" on public.site_content;
create policy "admin insert" on public.site_content for insert to authenticated
  with check (auth.uid() = 'PASTE_ADMIN_UID'::uuid);

drop policy if exists "admin update" on public.site_content;
create policy "admin update" on public.site_content for update to authenticated
  using (auth.uid() = 'PASTE_ADMIN_UID'::uuid) with check (auth.uid() = 'PASTE_ADMIN_UID'::uuid);
