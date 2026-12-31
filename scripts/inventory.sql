-- Run manually after 0011. No auth records or memberships are needed.
create temp table rg_company on commit drop as
select *, ('de080001-0000-4000-8000-'||left(md5(iso),12))::uuid org
from (values @companies) c(iso,country,company,handle,currency,hx,hy,industry);
create temp table rg_site on commit drop as select * from (values @sites) s(site,iso,city,region);
create temp table rg_product on commit drop as select * from (values @products) p(asset,category,material,quality,spec,unit,packing,reuse);
create temp table rg_inventory on commit drop as
select *,('de080002-0000-4'||lpad(lot::text,3,'0')||'-8000-'||left(md5(iso),12))::uuid lid,
 ('de080003-'||lpad(asset::text,4,'0')||'-4'||lpad(lot::text,3,'0')||'-8000-'||left(md5(iso),12))::uuid photo,
 timestamptz '2026-11-30 12:00:00+00'-age_seconds*interval '1 second' as listed
from (values @lots) l(site,lot,asset,qty,price,pricing,status,lon,lat,age_seconds,batch)
join rg_product using(asset) join rg_site using(site) join rg_company using(iso);

insert into public.organizations(id,slug,name,industry,description,country,state,city,address,location,is_demo,updated_at)
select org,handle,company,industry,'Fictional materials exchange based in '||city||'. Coordinates surplus collection for local suppliers, specializing in '||lower(industry)||'. Demo profile only.',
 country,region,city,'Approximate demo office, '||city,extensions.st_setsrid(extensions.st_makepoint(hx,hy),4326),true,timestamptz '2026-05-01 00:00:00+00'
from rg_company join rg_site using(iso) where site=iso||'0'
on conflict(id) do nothing;
do $$ begin
 if exists(select from rg_company c left join public.organizations o on o.id=c.org
 where o.is_demo is not true or o.slug<>c.handle or o.created_by is not null
 or exists(select from public.organization_members where organization_id=c.org))
 then raise exception 'Unexpected company identity or membership. No demo changes applied.'; end if;
end $$;

insert into public.material_listings(id,organization_id,category_id,title,slug,description,condition,specifications,
 quantity,unit,price,currency,pricing_type,status,pickup_location,pickup_country,pickup_state,pickup_city,
 is_demo,version,created_at,updated_at,map_visibility)
select lid,org,c.id,
 material||' · '||qty||' '||unit||' · '||city||' / '||batch,
 regexp_replace(lower(material),'[^a-z0-9]+','-','g')||'-'||lid,
 case lot%3 when 0 then 'Collected in '||city||' and prepared for '||reuse||'. '
 when 1 then 'Surplus from a '||city||' production run, suitable for '||reuse||'. '
 else 'Sorted in '||city||' for reuse in '||reuse||'. ' end ||
 qty||' '||unit||' in '||packing||'. '||spec||'. Batch '||batch||'. Approximate demo pickup area only.',
 quality,jsonb_build_object('subcategory',material,'technical',spec,'physical',packing,'notes','Suggested application — '||reuse),
 qty,unit,price,currency,pricing,status,extensions.st_setsrid(extensions.st_makepoint(lon,lat),4326),
 country,region,city,true,1,listed,listed,'approximate'
from rg_inventory join public.material_categories c on c.name=category
on conflict(id) do nothing;
do $$ begin
 if exists(select from rg_inventory r left join public.material_listings l on l.id=r.lid
 where l.is_demo is not true or l.created_by is not null or l.organization_id<>r.org or right(l.slug,36)<>r.lid::text)
 then raise exception 'Missing category or unexpected inventory identity'; end if;
end $$;

insert into public.listing_images(id,listing_id,path,position)
select photo,lid,'demo/v1/'||asset||'.webp',0 from rg_inventory
on conflict(id) do nothing;
do $$ begin
 if exists(select from rg_inventory r left join public.listing_images i on i.id=r.photo
 where i.listing_id is distinct from r.lid or i.position<>0 or i.path<>'demo/v1/'||r.asset||'.webp')
 then raise exception 'Unexpected image identity'; end if;
end $$;
select country,count(*) listings,count(*) filter(where status='available') available from rg_inventory group by country order by listings desc;
commit;
