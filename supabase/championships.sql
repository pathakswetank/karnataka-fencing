-- Upcoming championship dates. Run in the SQL Editor after schema.sql. Safe to run again.
create table if not exists public.championships (
  id        bigint generated always as identity primary key,
  name      text not null check (length(trim(name)) between 1 and 120),
  starts_on date not null,
  ends_on   date not null,
  venue     text not null default '' check (length(venue) <= 160),
  details   text not null default '' check (length(details) <= 1000),
  check (ends_on >= starts_on)
);
alter table public.championships enable row level security;
drop policy if exists "anyone reads championships" on public.championships;
create policy "anyone reads championships" on public.championships for select using (true);
drop policy if exists "staff manage championships" on public.championships;
create policy "staff manage championships" on public.championships for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select on public.championships to anon, authenticated;
grant insert, update, delete on public.championships to authenticated;
