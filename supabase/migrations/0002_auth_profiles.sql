-- Apply once after 0001. Unexpected existing objects abort the transaction.
begin;
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null check (char_length(btrim(full_name)) between 2 and 100 and full_name !~ '[[:cntrl:]]'),
 created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select, update(full_name) on public.profiles to authenticated;

-- Only report the calling user's own session. No caller-supplied identifiers.
create function public.has_active_session() returns boolean
language sql stable security definer set search_path = ''
as $$
 select exists (
   select 1 from auth.sessions s
   where s.user_id = auth.uid()
     and s.id = (auth.jwt()->>'session_id')::uuid
     and (s.not_after is null or s.not_after > now())
 );
$$;
revoke all on function public.has_active_session() from public, anon, authenticated;
grant execute on function public.has_active_session() to authenticated;

create policy profiles_read_self on public.profiles for select to authenticated
using (id = (select auth.uid()) and (select public.has_active_session()));
create policy profiles_update_self on public.profiles for update to authenticated
using (id = (select auth.uid()) and (select public.has_active_session()))
with check (id = (select auth.uid()) and (select public.has_active_session()));

create function public.initialize_profile() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
 display_name text := btrim(new.raw_user_meta_data->>'full_name');
begin
 if display_name is null or char_length(display_name) not between 2 and 100 or display_name ~ '[[:cntrl:]]' then
   raise exception 'Valid full name required';
 end if;
 insert into public.profiles (id,full_name) values(new.id,display_name);
 return new;
end;
$$;
revoke all on function public.initialize_profile() from public, anon, authenticated;
create trigger reusegrid_profile_after_signup after insert on auth.users
for each row execute function public.initialize_profile();
commit;
