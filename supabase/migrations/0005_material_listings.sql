-- Module 04. Install once after the organization and logo migrations.
begin;
create table public.material_categories (
 id uuid primary key default gen_random_uuid(),
 name text unique not null check(length(btrim(name)) between 1 and 100)
);
insert into public.material_categories(name) values
 ('Metal and Scrap'),('Plastic and Polymer'),('Textile and Fabric'),('Wood and Timber'),
 ('Paper and Cardboard'),('Rubber'),('Glass'),('Agricultural By-products');

create table public.material_listings (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete restrict,
 category_id uuid not null references public.material_categories(id) on delete restrict,
 title text not null check(length(btrim(title)) between 3 and 150),
 slug text unique not null,
 description text not null check(length(btrim(description)) between 10 and 4000),
 condition text not null check(condition in ('unused','offcuts','regrind','used','other')),
 specifications jsonb not null check(jsonb_typeof(specifications)='object' and octet_length(specifications::text)<=12000
  and specifications - array['subcategory','composition','technical','physical','notes']::text[]='{}'::jsonb
  and not jsonb_path_exists(specifications,'$.* ? (@.type() != "string")')),
 quantity numeric not null check(quantity>0 and quantity<=999999999999 and scale(quantity)<=4),
 unit text not null check(unit in ('kg','tonnes','litres','pieces','cubic metres','units','metres','pallets')),
 price numeric check(price>=0 and price<=999999999999 and scale(price)<=4),
 currency text not null check(currency in ('INR','USD','EUR','GBP','CAD','AUD','JPY','AED')),
 pricing_type text not null check(pricing_type in ('fixed','negotiable','contact')),
 check((pricing_type='contact')=(price is null)),
 status text not null default 'draft' check(status in ('draft','available','reserved','sold','archived')),
 pickup_location extensions.geography(point,4326) not null,
 pickup_country text not null check(length(btrim(pickup_country)) between 1 and 100),
 pickup_state text not null check(length(btrim(pickup_state)) between 1 and 100),
 pickup_city text not null check(length(btrim(pickup_city)) between 1 and 100),
 is_demo boolean not null default false,
 created_by uuid not null references auth.users(id) on delete restrict,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 version integer not null default 0 check(version>=0),
 check(version>0 or status='draft')
);
create index listing_org_created on public.material_listings(organization_id,created_at desc,id);
create index listing_category on public.material_listings(category_id);
create index listing_status_created on public.material_listings(status,created_at desc);
create index listing_created on public.material_listings(created_at desc);
create index listing_pickup_gist on public.material_listings using gist(pickup_location);
create index listing_author on public.material_listings(created_by);

-- Position zero is the primary photograph. New objects have immutable file names.
create table public.listing_images (
 id uuid primary key,
 listing_id uuid not null references public.material_listings(id) on delete cascade,
 path text unique not null,
 position smallint not null check(position between 0 and 7),
 unique(listing_id,position) deferrable initially deferred
);
-- Unlinked objects survive the parent delete until confirmed absent in Storage.
create table public.listing_file_queue (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id),
 listing_id uuid not null,
 batch uuid,
 path text generated always as ('listings/'||organization_id::text||'/'||listing_id::text||'/image-'||id::text||'.webp') stored unique,
 expires_at timestamptz not null default now()+interval '30 minutes'
);
create index listing_queue_owner on public.listing_file_queue(organization_id,expires_at);
alter table public.material_categories enable row level security;
alter table public.material_listings enable row level security;
alter table public.listing_images enable row level security;
alter table public.listing_file_queue enable row level security;
revoke all on public.material_categories,public.material_listings,public.listing_images,public.listing_file_queue from public,anon,authenticated;
grant select on public.material_categories to authenticated,anon;
grant select on public.material_listings,public.listing_images to authenticated;
create policy category_read on public.material_categories for select to authenticated,anon using(true);
create policy listing_owner_read on public.material_listings for select to authenticated using (
 organization_id in (select organization_id from public.organization_members where user_id=auth.uid() and role='owner')
);
create policy listing_image_owner_read on public.listing_images for select to authenticated using (
 exists(select 1 from public.material_listings l where l.id=listing_id)
);

create function public.listing_actor() returns uuid language plpgsql stable security definer set search_path='' as $$
declare org uuid;
begin
 select m.organization_id into org from public.organization_members m join auth.users u on u.id=m.user_id
 where m.user_id=auth.uid() and m.role='owner' and u.email_confirmed_at is not null and public.has_active_session();
 if org is null then raise exception 'Owner required' using errcode='42501'; end if;
 return org;
end $$;
revoke all on function public.listing_actor() from public,anon,authenticated;

-- Only whitelisted fields are copied from the form. Never accept IDs of actors or organizations.
create function public.listing_fields(p jsonb) returns public.material_listings language plpgsql set search_path='' as $$
declare r public.material_listings; lat float8:=(p->>'latitude')::float8; lon float8:=(p->>'longitude')::float8;
begin
 if p->'confirmed' is distinct from 'true'::jsonb or lat is null or lon is null or
   not(lat between -90 and 90 and lon between -180 and 180) then raise exception 'Confirm pickup' using errcode='22023'; end if;
 r.pickup_location:=extensions.st_setsrid(extensions.st_makepoint(lon,lat),4326)::extensions.geography;
 r.pickup_country:=btrim(p->>'pickup_country'); r.pickup_state:=btrim(p->>'pickup_state'); r.pickup_city:=btrim(p->>'pickup_city');
 r.category_id:=(p->>'category_id')::uuid; r.title:=btrim(p->>'title'); r.description:=btrim(p->>'description');
 r.condition:=p->>'condition'; r.specifications:=p->'specifications';
 r.quantity:=(p->>'quantity')::numeric; r.unit:=p->>'unit'; r.price:=(p->>'price')::numeric;
 r.currency:=p->>'currency'; r.pricing_type:=p->>'pricing_type'; r.status:=p->>'status';
 return r;
end $$;
revoke all on function public.listing_fields(jsonb) from public,anon,authenticated;

-- A client-generated UUID is the idempotency key for a new form. Version 0 is a private staging draft.
create function public.prepare_listing(target uuid,expected integer,p jsonb,incoming integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare org uuid:=public.listing_actor(); r public.material_listings:=public.listing_fields(p);
 token uuid:=gen_random_uuid(); files jsonb; base text;
begin
 if incoming is null or incoming not between 0 and 8 or expected is null then raise exception 'Invalid batch' using errcode='22023'; end if;
 if expected=0 then
   base:=trim(both '-' from left(regexp_replace(lower(r.title),'[^a-z0-9]+','-','g'),80));
   insert into public.material_listings(id,organization_id,created_by,slug,title,category_id,description,condition,specifications,quantity,unit,price,currency,pricing_type,pickup_location,pickup_country,pickup_state,pickup_city)
   values(target,org,auth.uid(),coalesce(nullif(base,''),'material')||'-'||target::text,r.title,r.category_id,r.description,r.condition,r.specifications,r.quantity,r.unit,r.price,r.currency,r.pricing_type,r.pickup_location,r.pickup_country,r.pickup_state,r.pickup_city);
 else
   perform 1 from public.material_listings where id=target and organization_id=org and version=expected for update;
   if not found then raise exception 'Listing changed' using errcode='40001'; end if;
 end if;
 with added as (
   insert into public.listing_file_queue(organization_id,listing_id,batch)
   select org,target,token from generate_series(1,incoming) returning id,path
 ) select coalesce(jsonb_agg(jsonb_build_object('id',id,'path',path)),'[]'::jsonb) into files from added;
 return jsonb_build_object('batch',token,'files',files);
end $$;

create function public.finish_listing(target uuid,expected integer,p jsonb,token uuid,photos uuid[])
returns integer language plpgsql security definer set search_path='' as $$
declare org uuid:=public.listing_actor(); r public.material_listings:=public.listing_fields(p);
 photo uuid; n integer:=0; object_key text;
begin
 perform 1 from public.material_listings where id=target and organization_id=org and version=expected for update;
 if not found then raise exception 'Listing changed' using errcode='40001'; end if;
 if photos is null or cardinality(photos)>8 or cardinality(photos)<>(select count(distinct x) from unnest(photos) x)
 or (r.status<>'draft' and cardinality(photos)=0) then raise exception 'Invalid photos' using errcode='22023'; end if;
 insert into public.listing_file_queue(id,organization_id,listing_id)
 select id,org,target from public.listing_images where listing_id=target and not(id=any(photos));
 delete from public.listing_images where listing_id=target and not(id=any(photos));
 foreach photo in array photos loop
   select path into object_key from public.listing_images where listing_id=target and id=photo;
   if found then
     update public.listing_images set position=n where id=photo;
   else
     delete from public.listing_file_queue where id=photo and organization_id=org and listing_id=target
       and batch=token and expires_at>now() returning path into object_key;
     if not found then raise exception 'Invalid photo' using errcode='22023'; end if;
     insert into public.listing_images(id,listing_id,path,position) values(photo,target,object_key,n);
   end if;
   if not exists(select 1 from storage.objects where bucket_id='material-images' and name=object_key)
    then raise exception 'Missing photo' using errcode='22023'; end if;
   n:=n+1;
 end loop;
 if exists(select 1 from public.listing_file_queue where batch=token and listing_id=target) then
   raise exception 'Unfinished upload' using errcode='22023';
 end if;
 update public.material_listings set title=r.title,category_id=r.category_id,description=r.description,
 condition=r.condition,specifications=r.specifications,quantity=r.quantity,unit=r.unit,price=r.price,currency=r.currency,
 pricing_type=r.pricing_type,status=r.status,pickup_location=r.pickup_location,pickup_country=r.pickup_country,
 pickup_state=r.pickup_state,pickup_city=r.pickup_city,updated_at=clock_timestamp(),version=version+1 where id=target;
 return expected+1;
end $$;

create function public.manage_listing(target uuid,expected integer,new_status text)
returns void language plpgsql security definer set search_path='' as $$
declare org uuid:=public.listing_actor();
begin
 perform 1 from public.material_listings where id=target and organization_id=org and version=expected and version>0 for update;
 if not found then raise exception 'Listing changed' using errcode='40001'; end if;
 if new_status='delete' then
   insert into public.listing_file_queue(id,organization_id,listing_id)
    select id,org,target from public.listing_images where listing_id=target;
   update public.listing_file_queue set batch=null where listing_id=target and organization_id=org;
   delete from public.material_listings where id=target;
 else
   if new_status<>'draft' and (not exists(select 1 from public.listing_images where listing_id=target)
    or exists(select 1 from public.listing_images i where i.listing_id=target and not exists(
      select 1 from storage.objects s where s.name=i.path and s.bucket_id='material-images'))) then
     raise exception 'Photos required' using errcode='22023'; end if;
   update public.material_listings set status=new_status,version=version+1,updated_at=now() where id=target;
 end if;
end $$;

-- Mark failed/abandoned uploads for Storage API deletion. Never delete storage.objects in SQL.
create function public.listing_cleanup(failed_batch uuid default null,failed_draft uuid default null)
returns setof text language plpgsql security definer set search_path='' as $$
declare org uuid:=public.listing_actor();
begin
 delete from public.material_listings where organization_id=org and version=0 and
   (id=failed_draft or created_at<now()-interval '30 minutes');
 update public.listing_file_queue set batch=null where organization_id=org and batch is not null
 and (batch=failed_batch or expires_at<=now() or (listing_id=failed_draft and not exists(select 1 from public.material_listings where id=failed_draft)));
 delete from public.listing_file_queue q where q.organization_id=org and q.batch is null
 and not exists(select 1 from storage.objects s where s.bucket_id='material-images' and s.name=q.path);
 return query select path from public.listing_file_queue where organization_id=org and batch is null order by expires_at limit 80;
end $$;

create function public.listing_detail(target uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select (to_jsonb(l)-'created_by'-'pickup_location') || jsonb_build_object(
   'latitude',extensions.st_y(l.pickup_location::extensions.geometry),'longitude',extensions.st_x(l.pickup_location::extensions.geometry),
   'category',c.name,'company',public.public_company(l.organization_id),
   'photos',coalesce((select jsonb_agg(i.id order by i.position) from public.listing_images i where i.listing_id=l.id),'[]'::jsonb))
 from public.material_listings l join public.material_categories c on c.id=l.category_id
 where l.id=target and l.version>0 and (l.status='available' or
   exists(select 1 from public.organization_members where organization_id=l.organization_id and user_id=auth.uid() and public.has_active_session()))
$$;
revoke all on function public.prepare_listing(uuid,integer,jsonb,integer),public.finish_listing(uuid,integer,jsonb,uuid,uuid[]),
 public.manage_listing(uuid,integer,text),public.listing_cleanup(uuid,uuid),public.listing_detail(uuid) from public,anon,authenticated;
grant execute on function public.prepare_listing(uuid,integer,jsonb,integer),public.finish_listing(uuid,integer,jsonb,uuid,uuid[]),
 public.manage_listing(uuid,integer,text),public.listing_cleanup(uuid,uuid),public.listing_detail(uuid) to authenticated;
grant execute on function public.listing_detail(uuid) to anon;
-- A bounded company showcase only. No cross-company discovery.
create function public.company_materials(company_id uuid) returns table(id uuid,title text,photo uuid,is_demo boolean)
language sql stable security definer set search_path='' as $$
 select l.id,l.title,i.id,l.is_demo from public.material_listings l
 join public.listing_images i on i.listing_id=l.id and i.position=0
 where l.organization_id=company_id and l.status='available'
 order by l.created_at desc,l.id limit 6
$$;
revoke all on function public.company_materials(uuid) from public;
grant execute on function public.company_materials(uuid) to anon,authenticated;
commit;
