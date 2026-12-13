-- Staff sign-up with one-time invite codes. Run in the SQL Editor after schema.sql. Safe to run again.
--
-- To invite one person, run this and send them the code it shows:
--   insert into public.invite_codes default values returning code;

create table if not exists public.invite_codes (
  code       text primary key default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),
  expires_at timestamptz not null default now() + interval '7 days',
  used_at    timestamptz,
  used_email text
);
-- no policies and no grants: the website cannot read or create codes
alter table public.invite_codes enable row level security;
revoke all on public.invite_codes from anon, authenticated;

-- A signed-in account hands in a code. A good, unused one makes the account staff.
create or replace function public.redeem_code(invite text) returns boolean
  language plpgsql security definer set search_path = ''
  as $$
begin
  if auth.uid() is null then return false; end if;
  update public.invite_codes
     set used_at = now(), used_email = (select email from auth.users where id = auth.uid())
   where code = lower(trim(invite)) and used_at is null and expires_at > now();
  if not found then return false; end if;
  insert into public.admins (user_id) values (auth.uid()) on conflict do nothing;
  return true;
end $$;
revoke execute on function public.redeem_code(text) from public, anon;
grant execute on function public.redeem_code(text) to authenticated;
