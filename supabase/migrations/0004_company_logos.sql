-- Private bucket. Only company logos are published through scoped read policies.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('material-images','material-images',false,5242880,array['image/webp'])
on conflict(id) do nothing;
do $$ begin
 if not exists(select 1 from storage.buckets where id='material-images' and not public
   and file_size_limit=5242880 and allowed_mime_types=array['image/webp']::text[]) then
   raise exception 'Review existing material-images bucket settings before proceeding';
 end if;
end $$;

create function public.owns_logo(object_name text) returns boolean
language sql stable security invoker set search_path='' as $$
 select exists(select 1 from public.organization_members m
 where m.user_id=auth.uid() and m.role='owner' and object_name='organizations/'||m.organization_id::text||'/logo.webp')
$$;
revoke all on function public.owns_logo(text) from public,anon,authenticated;
grant execute on function public.owns_logo(text) to authenticated;

create policy company_logo_read on storage.objects for select to anon,authenticated
using(bucket_id='material-images' and name ~ '^organizations/[0-9a-f-]{36}/logo[.]webp$');
create policy company_logo_insert on storage.objects for insert to authenticated
with check(bucket_id='material-images' and public.owns_logo(name));
create policy company_logo_replace on storage.objects for update to authenticated
using(bucket_id='material-images' and public.owns_logo(name))
with check(bucket_id='material-images' and public.owns_logo(name));
-- Upsert replaces the one deterministic object. No direct delete grant.
create function public.attach_company_logo() returns uuid language plpgsql security definer set search_path='' as $$
declare org uuid;
begin
 if not public.has_active_session() then raise exception 'Session required' using errcode='42501'; end if;
 select organization_id into org from public.organization_members where user_id=auth.uid() and role='owner';
 update public.organizations o set logo_path='organizations/'||org::text||'/logo.webp', updated_at=now()
 where o.id=org and created_by=auth.uid() and exists(
   select 1 from storage.objects s where s.bucket_id='material-images' and s.name='organizations/'||org::text||'/logo.webp'
 );
 if not found then raise exception 'Logo unavailable' using errcode='42501'; end if;
 return org;
end $$;
revoke all on function public.attach_company_logo() from public,anon,authenticated;
grant execute on function public.attach_company_logo() to authenticated;
commit;
