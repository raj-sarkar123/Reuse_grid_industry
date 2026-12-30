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
