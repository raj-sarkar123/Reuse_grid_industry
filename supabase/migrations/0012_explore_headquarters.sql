-- Apply once after 0011. Explore consent is independent of contact sharing.
begin;
alter table public.organizations add column publish_headquarters boolean not null default false;

-- Only an approved public projection is readable. Never grant public access to organizations.
create table public.explore_headquarters (
 id uuid primary key references public.organizations(id) on delete cascade,
 point extensions.geometry(Point,4326) not null,
 name text not null, industry text not null, city text not null, country text not null,
 summary text not null, logo_version timestamptz, is_demo boolean not null
);
create index explore_headquarters_bounds on public.explore_headquarters using gist(point);
alter table public.explore_headquarters enable row level security;
revoke all on public.explore_headquarters from public,anon,authenticated;
grant select on public.explore_headquarters to anon,authenticated;
create policy public_headquarters_read on public.explore_headquarters for select to anon,authenticated using(true);
grant usage on schema extensions to anon;

-- Publish only rounded coordinates from the owner-authorized row. Revocation is transactional.
create function public.sync_explore_headquarters() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not new.publish_headquarters then
   delete from public.explore_headquarters where id=new.id;
   return null;
 end if;
 insert into public.explore_headquarters(id,point,name,industry,city,country,summary,logo_version,is_demo)
 values(new.id,extensions.st_setsrid(extensions.st_makepoint(
   round(extensions.st_x(new.location::extensions.geometry)::numeric,1)::float8,
   round(extensions.st_y(new.location::extensions.geometry)::numeric,1)::float8),4326),
   new.name,new.industry,new.city,new.country,left(new.description,180),
   case when new.logo_path is not null then new.updated_at end,new.is_demo)
 on conflict(id) do update set point=excluded.point,name=excluded.name,industry=excluded.industry,
 city=excluded.city,country=excluded.country,summary=excluded.summary,
 logo_version=excluded.logo_version,is_demo=excluded.is_demo;
 return null;
end $$;
revoke all on function public.sync_explore_headquarters() from public,anon,authenticated;
create trigger publish_explore_headquarters after insert or update on public.organizations
 for each row execute function public.sync_explore_headquarters();

-- Pin queries run as the caller, including for anonymous visitors.
create function public.get_map_companies(west float8,south float8,east float8,north float8)
returns table(id uuid,longitude float8,latitude float8)
language sql stable security invoker set search_path='' set plan_cache_mode='force_custom_plan' as $$
 select h.id,extensions.st_x(h.point),extensions.st_y(h.point)
 from public.explore_headquarters h
 where west between -180 and 180 and east between -180 and 180 and south>=-90 and north<=90
 and north>south and west<>east and not(west=180 and east=-180) and
 case when west<east then extensions.st_intersects(h.point,extensions.st_makeenvelope(west,south,east,north,4326))
 else extensions.st_intersects(h.point,extensions.st_makeenvelope(west,south,180,north,4326))
   or extensions.st_intersects(h.point,extensions.st_makeenvelope(-180,south,east,north,4326)) end
 order by h.id limit 201
$$;

-- Existing inventory RLS is owner-only. This narrow aggregate has no access to HQ data in its query.
create index available_company_inventory on public.material_listings(organization_id) where status='available';
create function public.available_material_count(company uuid) returns bigint
language sql stable security definer set search_path='' as $$
 select count(*) from public.material_listings where organization_id=company and status='available'
$$;
create function public.map_company_preview(company uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',h.id,'name',h.name,'industry',h.industry,'city',h.city,
 'country',h.country,'summary',h.summary,'logo_version',h.logo_version,'is_demo',h.is_demo,
 'available',public.available_material_count(h.id))
 from public.explore_headquarters h where h.id=company
$$;
revoke all on function public.get_map_companies(float8,float8,float8,float8), public.available_material_count(uuid), public.map_company_preview(uuid) from public;
grant execute on function public.get_map_companies(float8,float8,float8,float8), public.available_material_count(uuid), public.map_company_preview(uuid) to anon,authenticated;


-- Preserve the existing owner and session checks.
create or replace function public.write_company(p jsonb, creating boolean) returns uuid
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
   publish_headquarters=coalesce((p->'publish_headquarters')='true'::jsonb,publish_headquarters),
   publish_contacts=coalesce((p->>'publish_contacts')::boolean,false),
   country=btrim(p->>'country'), state=btrim(p->>'state'), city=btrim(p->>'city'), address=btrim(p->>'address'),
   location=point_hq, updated_at=now()
 where id=org and created_by=actor;
 if not found then raise exception 'Owner required' using errcode='42501'; end if;
 return org;
end $$;

-- Same shared discovery query, with one optional company UUID predicate before pagination.
create or replace function public.discovery_rows(filters jsonb, mapped boolean, west float8, south float8, east float8, north float8, cap int, focus text)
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
 or filters - array['q','sort','page','currency','minPrice','maxPrice','minQty','maxQty','condition','category','country','state','city','unit','pricing','company']::text[] <> '{}'::jsonb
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
   and (not filters?'company' or l.organization_id=(filters->>'company')::uuid)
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

commit;
