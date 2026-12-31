-- Module 08. Apply once after 0010. No inventory is created here.
begin;
alter table public.organizations
 add column is_demo boolean not null default false,
 alter column created_by drop not null,
 add constraint organization_creator_required check ((created_by is null)=is_demo);
alter table public.material_listings
 alter column created_by drop not null,
 add constraint listing_creator_required check (created_by is not null or is_demo);

-- Only the explicitly reserved demo namespace can share a photo. Preserve
-- uniqueness for every other key including all user uploads.
alter table public.listing_images drop constraint listing_images_path_key;
create unique index listing_images_private_path on public.listing_images(path)
 where path not like 'demo/v1/%';
create index listing_images_path_lookup on public.listing_images(path,listing_id);
alter table public.listing_images add constraint demo_photo_namespace check (
 path not like 'demo/v1/%' or (id::text like 'de080003-%' and
 path='demo/v1/'||ltrim(split_part(id::text,'-',2),'0')||'.webp'
 and split_part(id::text,'-',2) ~ '^00(0[1-9]|1[0-6])$'));

insert into public.material_categories(name) values
 ('Construction and Demolition Materials'),('Industrial Packaging')
 on conflict(name) do nothing;

create or replace function public.public_company(company_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',id,'is_demo',is_demo,'name',name,'industry',industry,'description',description,
   'website',website,'country',country,'state',state,'city',city,'logo_path',logo_path,'updated_at',updated_at,
   'email',case when publish_contacts then email else '' end,
   'phone',case when publish_contacts then phone else '' end,
   'longitude',round(extensions.st_x(location::extensions.geometry)::numeric,1),
   'latitude',round(extensions.st_y(location::extensions.geometry)::numeric,1))
 from public.organizations where id=company_id
$$;
commit;
