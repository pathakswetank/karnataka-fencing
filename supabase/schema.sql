-- KFA website database. Run this once in Supabase: SQL Editor > New query > paste > Run.
-- Then run seed-results.sql. Running this file again is safe.

-- Staff who may publish. Rows are added from the SQL Editor only (see README).
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;  -- no policies: the website cannot read or change it

create or replace function public.is_admin() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

create table if not exists public.results (
  id         bigint generated always as identity primary key,
  year       int  not null check (year between 2000 and 2100),
  age_group  text not null check (age_group in ('Sub Junior', 'Cadet', 'Junior', 'Senior')),
  weapon     text not null check (weapon in ('Foil', 'Épée', 'Sabre')),
  category   text not null check (category in ('Men', 'Women')),
  name       text not null check (length(trim(name)) between 1 and 100),
  club       text not null check (length(trim(club)) between 1 and 100),
  medal      text not null check (medal in ('Gold', 'Silver', 'Bronze')),
  unique (year, age_group, weapon, category, name, club)
);

create table if not exists public.athletes (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (length(trim(name)) between 1 and 100),
  club         text not null default '' check (length(club) <= 100),
  district     text not null default '' check (length(district) <= 60),
  weapon       text not null check (weapon in ('Foil', 'Épée', 'Sabre')),
  category     text not null check (category in ('Men', 'Women')),
  achievements text not null default '' check (length(achievements) <= 2000),
  photo_path   text,
  consent      boolean not null default false,
  published    boolean not null default false,
  -- a profile cannot go public without recorded consent (parent or guardian for minors)
  check (consent or not published)
);

alter table public.results  enable row level security;
alter table public.athletes enable row level security;

drop policy if exists "anyone reads results" on public.results;
create policy "anyone reads results" on public.results for select using (true);
drop policy if exists "staff manage results" on public.results;
create policy "staff manage results" on public.results for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "anyone reads published athletes" on public.athletes;
create policy "anyone reads published athletes" on public.athletes for select using (published);
drop policy if exists "staff manage athletes" on public.athletes;
create policy "staff manage athletes" on public.athletes for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.results, public.athletes to anon, authenticated;
grant insert, update, delete on public.results, public.athletes to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

-- Athlete photos. Public to view by their (random) address; only staff can add, list or remove.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('athlete-photos', 'athlete-photos', true, 2097152, array['image/jpeg'])
  on conflict (id) do nothing;
drop policy if exists "staff manage athlete photos" on storage.objects;
create policy "staff manage athlete photos" on storage.objects for all to authenticated
  using (bucket_id = 'athlete-photos' and public.is_admin())
  with check (bucket_id = 'athlete-photos' and public.is_admin());
