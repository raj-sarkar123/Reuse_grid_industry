-- Keep the private bucket and the separate logo namespace from 0004.
begin;
create function public.listing_file_access(object_name text, operation text)
returns boolean language sql stable security definer set search_path='' as $$
 select (operation='read' and exists(
  select 1 from public.listing_images i join public.material_listings l on i.listing_id=l.id
  where i.path=object_name and l.status='available'
 )) or (public.has_active_session() and exists(
  select 1 from public.organization_members m where m.user_id=auth.uid() and m.role='owner' and (
   (operation='read' and exists(
    select 1 from public.listing_images i join public.material_listings l on i.listing_id=l.id
    where i.path=object_name and l.organization_id=m.organization_id
   )) or exists(
    select 1 from public.listing_file_queue q where q.path=object_name and q.organization_id=m.organization_id and (
     operation='read' or (operation='remove' and q.batch is null) or
     (operation='upload' and q.batch is not null and q.expires_at>now() and exists(
       select 1 from public.material_listings l where l.id=q.listing_id and l.organization_id=m.organization_id
     ))
    )
   )
  )
 ))
$$;
revoke all on function public.listing_file_access(text,text) from public;
grant execute on function public.listing_file_access(text,text) to anon,authenticated;
create policy listing_photo_read on storage.objects for select to anon,authenticated
 using(bucket_id='material-images' and public.listing_file_access(name,'read'));
create policy listing_photo_upload on storage.objects for insert to authenticated
 with check(bucket_id='material-images' and public.listing_file_access(name,'upload'));
-- Replace by uploading to a fresh reservation, then swapping the metadata atomically.
create policy listing_photo_retire on storage.objects for delete to authenticated
 using(bucket_id='material-images' and public.listing_file_access(name,'remove'));
commit;
