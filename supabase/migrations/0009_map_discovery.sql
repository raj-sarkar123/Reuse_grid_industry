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
