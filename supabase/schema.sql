-- Module 01 baseline for a fresh Supabase project. Run manually.
-- Future company headquarters and listing pickup points each need
-- their own geography(Point,4326) column and GiST index.
-- Add RLS and ownership policies in the same migration as each table.
begin;
create schema if not exists extensions;
create extension if not exists postgis with schema extensions;
commit;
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
-- Module 03. Apply once after 0002. No changes to existing profiles.
begin;
grant usage on schema extensions to authenticated;
create table public.organizations (
 id uuid primary key default gen_random_uuid(),
 created_by uuid not null references auth.users(id) on delete restrict,
 slug text not null unique check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 name text not null check(length(btrim(name)) between 2 and 120),
 industry text not null check(length(btrim(industry)) between 1 and 100),
 description text not null default '' check(length(description)<=2000),
 website text not null default '' check(website='' or (length(website)<=500 and website ~ '^https?://[^[:space:]@]+$')),
 email text not null default '' check(email='' or (length(email)<=254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$')),
 phone text not null default '' check(phone='' or phone ~ '^[+0-9 ()-]{7,30}$'),
 publish_contacts boolean not null default false,
 country text not null check(length(btrim(country)) between 1 and 100),
 state text not null check(length(btrim(state)) between 1 and 100),
 city text not null check(length(btrim(city)) between 1 and 100),
 address text not null check(length(btrim(address)) between 3 and 300),
 location extensions.geography(POINT,4326) not null,
 logo_path text check(logo_path='organizations/'||id::text||'/logo.webp'),
 updated_at timestamptz not null default now()
);
create index organizations_hq_gist on public.organizations using gist(location);
create index organizations_creator_idx on public.organizations(created_by);
create table public.organization_members (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role='owner'),
 primary key(organization_id,user_id),
 unique(user_id), unique(organization_id)
);
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
revoke all on public.organizations,public.organization_members from public,anon,authenticated;
grant select on public.organizations,public.organization_members to authenticated;
create policy membership_self on public.organization_members for select to authenticated
using(user_id=(select auth.uid()) and (select public.has_active_session()));
create policy organization_self on public.organizations for select to authenticated
using(exists(select 1 from public.organization_members m where m.organization_id=id and m.user_id=(select auth.uid())));

-- Shared private implementation. Only the two wrappers below can invoke it.
create function public.write_company(p jsonb, creating boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 org uuid;
 base text;
 lat double precision := (p->>'latitude')::double precision;
 lon double precision := (p->>'longitude')::double precision;
 point_hq extensions.geography;
begin
 if actor is null or not public.has_active_session() or not exists(
   select 1 from auth.users where id=actor and email_confirmed_at is not null
 ) then raise exception 'Verified session required' using errcode='42501'; end if;
 if lat is null or lon is null or not (lat between -90 and 90 and lon between -180 and 180) then
   raise exception 'Invalid location' using errcode='22023';
 end if;
 point_hq := extensions.st_setsrid(extensions.st_makepoint(lon,lat),4326)::extensions.geography;
 select organization_id into org from public.organization_members where user_id=actor and role='owner';
 if creating then
   if org is not null then raise exception 'Already a member' using errcode='23505'; end if;
   base := trim(both '-' from left(regexp_replace(lower(p->>'name'),'[^a-z0-9]+','-','g'),80));
   if coalesce(base,'')='' then base:='company'; end if;
   org:=gen_random_uuid();
   insert into public.organizations(id,created_by,slug,name,industry,country,state,city,address,location)
   values(org,actor,base||'-'||replace(org::text,'-',''),btrim(p->>'name'),btrim(p->>'industry'),
     btrim(p->>'country'),btrim(p->>'state'),btrim(p->>'city'),btrim(p->>'address'),point_hq);
   insert into public.organization_members(organization_id,user_id,role) values(org,actor,'owner');
 elsif org is null then
   raise exception 'Owner required' using errcode='42501';
 end if;
 update public.organizations set
   name=btrim(p->>'name'), industry=btrim(p->>'industry'), description=coalesce(p->>'description',''),
   website=coalesce(p->>'website',''), email=coalesce(p->>'email',''), phone=coalesce(p->>'phone',''),
   publish_contacts=coalesce((p->>'publish_contacts')::boolean,false),
   country=btrim(p->>'country'), state=btrim(p->>'state'), city=btrim(p->>'city'), address=btrim(p->>'address'),
   location=point_hq, updated_at=now()
 where id=org and created_by=actor;
 if not found then raise exception 'Owner required' using errcode='42501'; end if;
 return org;
end $$;
revoke all on function public.write_company(jsonb,boolean) from public,anon,authenticated;

create function public.create_organization(profile jsonb) returns uuid
language sql security definer set search_path='' as $$ select public.write_company(profile,true) $$;
create function public.update_organization(profile jsonb) returns uuid
language sql security definer set search_path='' as $$ select public.write_company(profile,false) $$;

create function public.my_organization() returns jsonb
language sql stable security invoker set search_path='' as $$
 select (to_jsonb(o)-'location'-'created_by') || jsonb_build_object(
   'longitude',extensions.st_x(o.location::extensions.geometry),
   'latitude',extensions.st_y(o.location::extensions.geometry))
 from public.organizations o join public.organization_members m on m.organization_id=o.id
 where m.user_id=auth.uid() and m.role='owner'
$$;

-- Whitelist public fields. Never return a private row or a raw point.
create function public.public_company(company_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',id,'name',name,'industry',industry,'description',description,
   'website',website,'country',country,'state',state,'city',city,'logo_path',logo_path,'updated_at',updated_at,
   'email',case when publish_contacts then email else '' end,
   'phone',case when publish_contacts then phone else '' end,
   'longitude',round(extensions.st_x(location::extensions.geometry)::numeric,1),
   'latitude',round(extensions.st_y(location::extensions.geometry)::numeric,1))
 from public.organizations where id=company_id
$$;
revoke all on function public.create_organization(jsonb), public.update_organization(jsonb), public.my_organization(),public.public_company(uuid) from public,anon,authenticated;
grant execute on function public.create_organization(jsonb), public.update_organization(jsonb), public.my_organization() to authenticated;
grant execute on function public.public_company(uuid) to authenticated,anon;
commit;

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
-- Module 05. Run once after 0006. No change to owner policies or existing rows.
begin;
create function public.material_document(t text, d text, specs jsonb)
returns tsvector language sql immutable parallel safe set search_path='' as $$
 select to_tsvector('pg_catalog.simple'::regconfig, t || ' ' || d || ' ' ||
   coalesce(specs->>'subcategory','') || ' ' || coalesce(specs->>'composition','') || ' ' ||
   coalesce(specs->>'technical','') || ' ' || coalesce(specs->>'physical',''))
$$;
create index market_text on public.material_listings using gin
 (public.material_document(title,description,specifications)) where status='available';
create index market_price on public.material_listings(currency,price,id) where status='available';
create index market_quantity on public.material_listings(quantity,id) where status='available';

-- A separate public lookup keeps private owner previews outside the slug contract.
create function public.market_material(material_slug text) returns jsonb
language sql stable security definer set search_path='' as $$
 select public.listing_detail(l.id) - array['version','category_id','created_at','updated_at']::text[]
 from public.material_listings l where l.slug=material_slug and l.status='available'
$$;

create function public.market_search(filters jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer
set search_path='' set plan_cache_mode='force_custom_plan' as $$
declare
 phrase text:=btrim(coalesce(filters->>'q',''));
 ordering text:=coalesce(filters->>'sort','newest');
 page_num int:=coalesce((filters->>'page')::int,1);
 currency_code text:=filters->>'currency';
 low_price numeric:=(filters->>'minPrice')::numeric;
 high_price numeric:=(filters->>'maxPrice')::numeric;
 low_qty numeric:=(filters->>'minQty')::numeric;
 high_qty numeric:=(filters->>'maxQty')::numeric;
 words tsquery;
 result jsonb;
begin
 if jsonb_typeof(filters) is distinct from 'object' or octet_length(filters::text)>4096
 or filters - array['q','sort','page','currency','minPrice','maxPrice','minQty','maxQty','condition','category','country','state','city','unit']::text[] <> '{}'::jsonb
 or length(phrase)>100 or page_num not between 1 and 100000
 or ordering not in ('newest','oldest','priceAsc','priceDesc','qtyAsc','qtyDesc')
 or currency_code not in ('INR','USD','GBP','EUR','CAD','AUD','JPY','AED')
 or (currency_code is null and (ordering in ('priceAsc','priceDesc') or low_price is not null or high_price is not null))
 or low_price>high_price or low_qty>high_qty or least(low_price,high_price,low_qty,high_qty)<0
 or greatest(low_price,high_price,low_qty,high_qty)>999999999999
 then raise exception 'Invalid marketplace query' using errcode='22023'; end if;

 -- Build prefix terms solely from normalized lexemes. No user SQL or tsquery operators.
 if phrase<>'' then
   select to_tsquery('pg_catalog.simple',string_agg(quote_literal(term)||':*',' & '))
   into words from unnest(tsvector_to_array(to_tsvector('pg_catalog.simple',phrase))) term;
   if words is null then raise exception 'Invalid search' using errcode='22023'; end if;
 end if;

 with hits as (
   select id from public.material_listings where status='available' and
     public.material_document(title,description,specifications) @@ words
   union
   select m.id from public.material_listings m join public.material_categories c on c.id=m.category_id
    where m.status='available' and to_tsvector('pg_catalog.simple',c.name) @@ words
 ), matched as not materialized (
   select l.* from public.material_listings l
   where l.status='available' and (words is null or l.id in (select id from hits))
   and (not filters?'category' or l.category_id=(filters->>'category')::uuid)
   and (not filters?'condition' or l.condition=filters->>'condition')
   and (not filters?'unit' or l.unit=filters->>'unit')
   and (not filters?'country' or lower(l.pickup_country)=lower(filters->>'country'))
   and (not filters?'state' or lower(l.pickup_state)=lower(filters->>'state'))
   and (not filters?'city' or lower(l.pickup_city)=lower(filters->>'city'))
   and (low_qty is null or l.quantity>=low_qty) and (high_qty is null or l.quantity<=high_qty)
   and (currency_code is null or l.currency=currency_code)
   and (low_price is null or l.price>=low_price) and (high_price is null or l.price<=high_price)
 ), batch as (
   select id,organization_id,category_id,slug,title,condition,quantity,unit,price,currency,pricing_type,
    pickup_city,pickup_country,is_demo,created_at from matched
   order by case when ordering='newest' then created_at end desc,
    case when ordering='oldest' then created_at end,
    case when ordering='priceAsc' then price end asc nulls last,
    case when ordering='priceDesc' then price end desc nulls last,
    case when ordering='qtyAsc' then quantity end,
    case when ordering='qtyDesc' then quantity end desc,id
   limit 20 offset (page_num-1)*20
 ), numbered as (select batch.*,row_number() over () as ordinal from batch)
 select jsonb_build_object(
   'total',(select count(*) from matched),
   'categories',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name) order by name),'[]') from public.material_categories),
   'items',coalesce((select jsonb_agg(jsonb_build_object(
    'slug',n.slug,'title',n.title,'condition',n.condition,'quantity',n.quantity,'unit',n.unit,
    'price',n.price,'currency',n.currency,'pricing_type',n.pricing_type,'category',c.name,
    'city',n.pickup_city,'country',n.pickup_country,'company',o.name,'is_demo',n.is_demo,
    'image',case when i.id is not null then '/api/listing-image/'||n.organization_id||'/'||n.id||'/'||i.id||'?thumb' end
   ) order by n.ordinal)
   from numbered n join public.material_categories c on c.id=n.category_id
   join public.organizations o on o.id=n.organization_id
   left join public.listing_images i on i.listing_id=n.id and i.position=0),'[]')
 ) into result;
 return result;
end $$;
revoke all on function public.market_search(jsonb),public.market_material(text) from public;
grant execute on function public.market_search(jsonb),public.market_material(text) to anon,authenticated;
commit;
-- Apply after 0007. Preserve function grants and exclude the viewer's company before counting and paging.
begin;
create or replace function public.market_search(filters jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security definer
set search_path='' set plan_cache_mode='force_custom_plan' as $$
declare
 phrase text:=btrim(coalesce(filters->>'q',''));
 ordering text:=coalesce(filters->>'sort','newest');
 page_num int:=coalesce((filters->>'page')::int,1);
 currency_code text:=filters->>'currency';
 low_price numeric:=(filters->>'minPrice')::numeric;
 high_price numeric:=(filters->>'maxPrice')::numeric;
 low_qty numeric:=(filters->>'minQty')::numeric;
 high_qty numeric:=(filters->>'maxQty')::numeric;
 -- Membership is unique per user. Anonymous and unaffiliated viewers have no excluded organization.
 viewer_org uuid := (select m.organization_id from public.organization_members m where m.user_id=auth.uid());
 words tsquery;
 result jsonb;
begin
 if jsonb_typeof(filters) is distinct from 'object' or octet_length(filters::text)>4096
 or filters - array['q','sort','page','currency','minPrice','maxPrice','minQty','maxQty','condition','category','country','state','city','unit']::text[] <> '{}'::jsonb
 or length(phrase)>100 or page_num not between 1 and 100000
 or ordering not in ('newest','oldest','priceAsc','priceDesc','qtyAsc','qtyDesc')
 or currency_code not in ('INR','USD','GBP','EUR','CAD','AUD','JPY','AED')
 or (currency_code is null and (ordering in ('priceAsc','priceDesc') or low_price is not null or high_price is not null))
 or low_price>high_price or low_qty>high_qty or least(low_price,high_price,low_qty,high_qty)<0
 or greatest(low_price,high_price,low_qty,high_qty)>999999999999
 then raise exception 'Invalid marketplace query' using errcode='22023'; end if;

 -- Build prefix terms solely from normalized lexemes. No user SQL or tsquery operators.
 if phrase<>'' then
   select to_tsquery('pg_catalog.simple',string_agg(quote_literal(term)||':*',' & '))
   into words from unnest(tsvector_to_array(to_tsvector('pg_catalog.simple',phrase))) term;
   if words is null then raise exception 'Invalid search' using errcode='22023'; end if;
 end if;

 with hits as (
   select id from public.material_listings where status='available' and
     public.material_document(title,description,specifications) @@ words
   union
   select m.id from public.material_listings m join public.material_categories c on c.id=m.category_id
    where m.status='available' and to_tsvector('pg_catalog.simple',c.name) @@ words
 ), matched as not materialized (
   select l.* from public.material_listings l
   where l.status='available' and (words is null or l.id in (select id from hits))
   and l.organization_id is distinct from viewer_org
   and (not filters?'category' or l.category_id=(filters->>'category')::uuid)
   and (not filters?'condition' or l.condition=filters->>'condition')
   and (not filters?'unit' or l.unit=filters->>'unit')
   and (not filters?'country' or lower(l.pickup_country)=lower(filters->>'country'))
   and (not filters?'state' or lower(l.pickup_state)=lower(filters->>'state'))
   and (not filters?'city' or lower(l.pickup_city)=lower(filters->>'city'))
   and (low_qty is null or l.quantity>=low_qty) and (high_qty is null or l.quantity<=high_qty)
   and (currency_code is null or l.currency=currency_code)
   and (low_price is null or l.price>=low_price) and (high_price is null or l.price<=high_price)
 ), batch as (
   select id,organization_id,category_id,slug,title,condition,quantity,unit,price,currency,pricing_type,
    pickup_city,pickup_country,is_demo,created_at from matched
   order by case when ordering='newest' then created_at end desc,
    case when ordering='oldest' then created_at end,
    case when ordering='priceAsc' then price end asc nulls last,
    case when ordering='priceDesc' then price end desc nulls last,
    case when ordering='qtyAsc' then quantity end,
    case when ordering='qtyDesc' then quantity end desc,id
   limit 20 offset (page_num-1)*20
 ), numbered as (select batch.*,row_number() over () as ordinal from batch)
 select jsonb_build_object(
   'total',(select count(*) from matched),
   'categories',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name) order by name),'[]') from public.material_categories),
   'items',coalesce((select jsonb_agg(jsonb_build_object(
    'slug',n.slug,'title',n.title,'condition',n.condition,'quantity',n.quantity,'unit',n.unit,
    'price',n.price,'currency',n.currency,'pricing_type',n.pricing_type,'category',c.name,
    'city',n.pickup_city,'country',n.pickup_country,'company',o.name,'is_demo',n.is_demo,
    'image',case when i.id is not null then '/api/listing-image/'||n.organization_id||'/'||n.id||'/'||i.id||'?thumb' end
   ) order by n.ordinal)
   from numbered n join public.material_categories c on c.id=n.category_id
   join public.organizations o on o.id=n.organization_id
   left join public.listing_images i on i.listing_id=n.id and i.position=0),'[]')
 ) into result;
 return result;
end $$;
commit;
-- Module 06. No existing pin is published automatically.
begin;
alter table public.material_listings
 add column map_visibility text not null default 'hidden' check(map_visibility in ('hidden','approximate','exact'));
alter table public.material_listings add column public_pickup_location extensions.geography(point,4326)
 generated always as (
 case map_visibility when 'exact' then pickup_location
 when 'approximate' then extensions.st_setsrid(extensions.st_makepoint(
   round(extensions.st_x(pickup_location::extensions.geometry)::numeric,1)::float8,
   round(extensions.st_y(pickup_location::extensions.geometry)::numeric,1)::float8
 ),4326)::extensions.geography end
 ) stored;
-- Planar lon/lat envelopes keep edges constant even for hemispheric viewports.
create index listing_public_bounds on public.material_listings using gist
 ((public_pickup_location::extensions.geometry))
 where status='available' and public_pickup_location is not null;

create or replace function public.finish_listing(target uuid,expected integer,p jsonb,token uuid,photos uuid[])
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
 map_visibility=coalesce(p->>'map_visibility','hidden'),pickup_state=r.pickup_state,pickup_city=r.pickup_city,updated_at=clock_timestamp(),version=version+1 where id=target;
 return expected+1;
end $$;

-- Only an active member can read operational coordinates, including in legacy UUID previews.
create or replace function public.listing_detail(target uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select (to_jsonb(l)-'created_by'-'pickup_location'-'public_pickup_location') || jsonb_build_object(
   'latitude',extensions.st_y(pin.geom),'longitude',extensions.st_x(pin.geom),
   'category',c.name,'company',public.public_company(l.organization_id),
   'photos',coalesce((select jsonb_agg(i.id order by i.position) from public.listing_images i where i.listing_id=l.id),'[]'::jsonb))
 from public.material_listings l join public.material_categories c on c.id=l.category_id
 cross join lateral (select exists(select 1 from public.organization_members m
   where m.organization_id=l.organization_id and m.user_id=auth.uid() and public.has_active_session()) as mine) viewer
 cross join lateral (select (case when viewer.mine then l.pickup_location else l.public_pickup_location end)::extensions.geometry as geom) pin
 where l.id=target and l.version>0 and (l.status='available' or viewer.mine)
$$;

-- Shared implementation. Only the fixed wrappers below may call this invoker function.
create function public.discovery_rows(filters jsonb, mapped boolean, west float8, south float8, east float8, north float8, cap int, focus text)
returns jsonb language plpgsql stable security invoker
set search_path='' set plan_cache_mode='force_custom_plan' as $$
declare
 phrase text:=btrim(coalesce(filters->>'q',''));
 ordering text:=coalesce(filters->>'sort','newest');
 page_num int:=coalesce((filters->>'page')::int,1);
 currency_code text:=filters->>'currency';
 low_price numeric:=(filters->>'minPrice')::numeric;
 high_price numeric:=(filters->>'maxPrice')::numeric;
 low_qty numeric:=(filters->>'minQty')::numeric;
 high_qty numeric:=(filters->>'maxQty')::numeric;
 -- Membership is unique per user. Anonymous and unaffiliated viewers have no excluded organization.
 viewer_org uuid := (select m.organization_id from public.organization_members m where m.user_id=auth.uid());
 box1 extensions.geometry;
 box2 extensions.geometry;
 words tsquery;
 result jsonb;
begin
 if mapped then
   if jsonb_typeof(filters) is distinct from 'object' or octet_length(filters::text)>4096 then
     raise exception 'Invalid filters' using errcode='22023'; end if;
   if exists(select 1 from jsonb_each(filters) x where
      case when x.key in ('minPrice','maxPrice','minQty','maxQty') then
        jsonb_typeof(x.value) not in ('number','string') or (filters->>x.key) !~ '^[0-9]{1,12}([.][0-9]{1,4})?$'
      else jsonb_typeof(x.value)<>'string' or length(btrim(filters->>x.key)) not between 1 and 100 end)
     or filters->>'unit' not in ('kg','tonnes','litres','pieces','cubic metres','units','metres','pallets')
     or filters->>'condition' not in ('unused','offcuts','regrind','used','other') then
     raise exception 'Invalid filters' using errcode='22023'; end if;
   if west is null or south is null or east is null or north is null or cap is null
     or not (west between -180 and 180 and east between -180 and 180 and south>=-90 and north<=90 and north>south)
     or west=east or (west=180 and east=-180) or cap not between 1 and 500
     or filters?'page' or (focus is not null and (length(focus)>120 or focus !~ '^[a-z0-9-]+$'))
     or filters->>'pricing' not in ('fixed','negotiable','contact') then
     raise exception 'Invalid map request' using errcode='22023'; end if;
   if west<east then
     box1:=extensions.st_makeenvelope(west,south,east,north,4326);
   else
     box1:=extensions.st_makeenvelope(west,south,180,north,4326);
     box2:=extensions.st_makeenvelope(-180,south,east,north,4326);
   end if;
 end if;
 if jsonb_typeof(filters) is distinct from 'object' or octet_length(filters::text)>4096
 or filters - array['q','sort','page','currency','minPrice','maxPrice','minQty','maxQty','condition','category','country','state','city','unit','pricing']::text[] <> '{}'::jsonb
 or length(phrase)>100 or page_num not between 1 and 100000
 or ordering not in ('newest','oldest','priceAsc','priceDesc','qtyAsc','qtyDesc')
 or currency_code not in ('INR','USD','GBP','EUR','CAD','AUD','JPY','AED')
 or (currency_code is null and (ordering in ('priceAsc','priceDesc') or low_price is not null or high_price is not null))
 or low_price>high_price or low_qty>high_qty or least(low_price,high_price,low_qty,high_qty)<0
 or greatest(low_price,high_price,low_qty,high_qty)>999999999999
 then raise exception 'Invalid marketplace query' using errcode='22023'; end if;

 -- Build prefix terms solely from normalized lexemes. No user SQL or tsquery operators.
 if phrase<>'' then
   select to_tsquery('pg_catalog.simple',string_agg(quote_literal(term)||':*',' & '))
   into words from unnest(tsvector_to_array(to_tsvector('pg_catalog.simple',phrase))) term;
   if words is null then raise exception 'Invalid search' using errcode='22023'; end if;
 end if;

 with hits as (
   select id from public.material_listings where status='available' and
     public.material_document(title,description,specifications) @@ words
   union
   select m.id from public.material_listings m join public.material_categories c on c.id=m.category_id
    where m.status='available' and to_tsvector('pg_catalog.simple',c.name) @@ words
 ), matched as not materialized (
   select l.* from public.material_listings l
   where l.status='available' and (words is null or l.id in (select id from hits))
   and l.organization_id is distinct from viewer_org
   and (not filters?'pricing' or l.pricing_type=filters->>'pricing')
   and (not mapped or (l.public_pickup_location is not null
     and (focus is null or l.slug=focus)
     and (extensions.st_intersects(l.public_pickup_location::extensions.geometry,box1)
       or extensions.st_intersects(l.public_pickup_location::extensions.geometry,box2))))
   and (not filters?'category' or l.category_id=(filters->>'category')::uuid)
   and (not filters?'condition' or l.condition=filters->>'condition')
   and (not filters?'unit' or l.unit=filters->>'unit')
   and (not filters?'country' or lower(l.pickup_country)=lower(filters->>'country'))
   and (not filters?'state' or lower(l.pickup_state)=lower(filters->>'state'))
   and (not filters?'city' or lower(l.pickup_city)=lower(filters->>'city'))
   and (low_qty is null or l.quantity>=low_qty) and (high_qty is null or l.quantity<=high_qty)
   and (currency_code is null or l.currency=currency_code)
   and (low_price is null or l.price>=low_price) and (high_price is null or l.price<=high_price)
 ), batch as (
   select id,organization_id,category_id,slug,title,condition,quantity,unit,price,currency,pricing_type,
    pickup_city,pickup_country,is_demo,created_at,public_pickup_location,map_visibility from matched
   order by case when ordering='newest' then created_at end desc,
    case when ordering='oldest' then created_at end,
    case when ordering='priceAsc' then price end asc nulls last,
    case when ordering='priceDesc' then price end desc nulls last,
    case when ordering='qtyAsc' then quantity end,
    case when ordering='qtyDesc' then quantity end desc,id
   limit (case when mapped then cap+1 else 20 end) offset (page_num-1)*20
 ), numbered as (select batch.*,row_number() over () as ordinal from batch)
 select jsonb_build_object(
   'total',case when mapped then least(cap,(select count(*) from batch)) else (select count(*) from matched) end,
   'truncated',mapped and (select count(*) from batch)>cap,
   'categories',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name) order by name),'[]') from public.material_categories),
   'items',coalesce((select jsonb_agg(jsonb_build_object(
    'slug',n.slug,'title',n.title,'condition',n.condition,'quantity',n.quantity,'unit',n.unit,
    'price',n.price,'currency',n.currency,'pricing_type',n.pricing_type,'category',c.name,
    'city',n.pickup_city,'country',n.pickup_country,'company',o.name,'is_demo',n.is_demo,
    'image',case when i.id is not null then '/api/listing-image/'||n.organization_id||'/'||n.id||'/'||i.id||'?thumb' end
   ) || case when mapped then jsonb_build_object(
    'id',n.id,'companyId',n.organization_id,'precision',n.map_visibility,
    'latitude',extensions.st_y(n.public_pickup_location::extensions.geometry),
    'longitude',extensions.st_x(n.public_pickup_location::extensions.geometry)
   ) else '{}'::jsonb end order by n.ordinal)
   from numbered n join public.material_categories c on c.id=n.category_id
   join public.organizations o on o.id=n.organization_id
   left join public.listing_images i on i.listing_id=n.id and i.position=0 where not mapped or n.ordinal<=cap),'[]')
 ) into result;
 return result;
end $$;

revoke all on function public.discovery_rows(jsonb,boolean,float8,float8,float8,float8,int,text) from public,anon,authenticated;

-- Owner-only base table RLS stays unchanged. The public projections enforce status,
-- membership exclusion and opt-in visibility in the same statement as the spatial filter.
create or replace function public.market_search(filters jsonb default '{}'::jsonb)
returns jsonb language sql stable security definer set search_path='' as $$
 select public.discovery_rows(filters,false,null,null,null,null,20,null)
$$;
create function public.get_map_listings(west float8,south float8,east float8,north float8,
 filters jsonb default '{}'::jsonb,cap int default 250,focus text default null)
returns jsonb language sql stable security definer set search_path='' as $$
 select public.discovery_rows(filters,true,west,south,east,north,cap,focus)
$$;
revoke all on function public.get_map_listings(float8,float8,float8,float8,jsonb,int,text) from public;
grant execute on function public.get_map_listings(float8,float8,float8,float8,jsonb,int,text) to anon,authenticated;
commit;
-- Module 07. Run once after 0009. No historical events are inferred.
begin;
create table public.organization_activity (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete restrict,
 actor_id uuid references public.profiles(id) on delete set null,
 entity_type text not null check(entity_type in ('listing','organization')),
 -- No FK to a listing: the historical reference survives permanent deletion.
 entity_id uuid not null,
 event_type text not null check(event_type in (
  'listing_created','listing_updated','listing_status_changed','listing_reserved',
  'listing_sold','listing_archived','listing_deleted','organization_updated')),
 metadata jsonb not null default '{}'::jsonb check(
   jsonb_typeof(metadata)='object' and
   metadata - array['title','from_status','to_status','quantity_changed']::text[]='{}'::jsonb),
 created_at timestamptz not null default clock_timestamp()
);
create index activity_company_time on public.organization_activity(organization_id,created_at desc,id desc);
create index activity_actor on public.organization_activity(actor_id) where actor_id is not null;
alter table public.organization_activity enable row level security;
revoke all on public.organization_activity from public,anon,authenticated;
grant select on public.organization_activity to authenticated;
create policy activity_member_read on public.organization_activity for select to authenticated using (
 organization_id in (select organization_id from public.organization_members where user_id=(select auth.uid()))
);

create function public.record_company_activity() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 org uuid;
 entity uuid;
 kind text:='listing';
 event text;
 details jsonb:='{}';
begin
 if tg_table_name='organizations' then
   if (to_jsonb(new)-'updated_at')=(to_jsonb(old)-'updated_at') then return null; end if;
   org:=new.id; entity:=new.id; kind:='organization'; event:='organization_updated';
 elsif tg_op='DELETE' then
   if old.version=0 then return null; end if;
   org:=old.organization_id; entity:=old.id; event:='listing_deleted';
   details:=jsonb_build_object('title',old.title,'from_status',old.status);
 else
   if new.version=0 then return null; end if;
   org:=new.organization_id; entity:=new.id;
   details:=jsonb_build_object('title',new.title);
   if tg_op='INSERT' or old.version=0 then
     event:='listing_created';
     details:=details||jsonb_build_object('to_status',new.status);
   elsif old.status is distinct from new.status then
     event:=case new.status when 'reserved' then 'listing_reserved'
       when 'sold' then 'listing_sold' when 'archived' then 'listing_archived'
       else 'listing_status_changed' end;
     details:=details||jsonb_build_object('from_status',old.status,'to_status',new.status);
   elsif new.version<>old.version then
     -- A committed save includes photo-only edits. Do not log every changed field.
     event:='listing_updated';
     if new.quantity<>old.quantity then
       details:=details||jsonb_build_object('quantity_changed',true);
     end if;
   else return null;
   end if;
 end if;
 insert into public.organization_activity(organization_id,actor_id,entity_type,entity_id,event_type,metadata)
 values(org,(select p.id from public.profiles p where p.id=auth.uid()),kind,entity,event,details);
 return null;
end $$;
revoke all on function public.record_company_activity() from public,anon,authenticated;
create trigger listing_activity after insert or update or delete on public.material_listings
 for each row execute function public.record_company_activity();
create trigger profile_activity after update on public.organizations
 for each row execute function public.record_company_activity();

-- All reads run as the caller. The membership policy also checks session validity.
create function public.dashboard_summary() returns jsonb language sql stable security invoker set search_path='' as $$
 with member as (
  select organization_id from public.organization_members where user_id=auth.uid() and role='owner'
 )
 select jsonb_build_object(
  'counts',(select jsonb_build_object(
    'total_listings',count(*),
    'available_listings',count(*) filter(where status='available'),
    'reserved_listings',count(*) filter(where status='reserved'),
    'sold_listings',count(*) filter(where status='sold'),
    'draft_listings',count(*) filter(where status='draft'),
    'archived_listings',count(*) filter(where status='archived')
   ) from public.material_listings l where l.organization_id=m.organization_id and l.version>0),
  'recent',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id) from (
    select l.id,l.slug,l.title,l.quantity,l.unit,l.price,l.currency,l.pricing_type,l.status,
      l.version,l.created_at,l.is_demo,l.pickup_city,c.name as category,i.id as photo,
      (l.status='available' and l.public_pickup_location is not null) as mapped
    from public.material_listings l
    join public.material_categories c on c.id=l.category_id
    left join public.listing_images i on i.listing_id=l.id and i.position=0
    where l.organization_id=m.organization_id and l.version>0
    order by l.created_at desc,l.id limit 6
   ) r),'[]'::jsonb)
 ) from member m
$$;

-- Five entries plus one lookahead row. Use the fifth timestamp and UUID as the next cursor.
create function public.dashboard_activity(before_time timestamptz default null,before_id uuid default null)
returns table(id uuid,created_at timestamptz,event_type text,metadata jsonb,actor_name text)
language sql stable security invoker set search_path='' as $$
 select a.id,a.created_at,a.event_type,a.metadata,p.full_name
 from public.organization_members m
 join public.organization_activity a on a.organization_id=m.organization_id
 left join public.profiles p on p.id=a.actor_id
 where m.user_id=auth.uid() and (
   (before_time is null and before_id is null) or
   (before_time is not null and before_id is not null and (a.created_at,a.id)<(before_time,before_id)))
 order by a.created_at desc,a.id desc limit 6
$$;
revoke all on function public.dashboard_summary(),public.dashboard_activity(timestamptz,uuid) from public,anon,authenticated;
grant execute on function public.dashboard_summary(),public.dashboard_activity(timestamptz,uuid) to authenticated;
commit;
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
