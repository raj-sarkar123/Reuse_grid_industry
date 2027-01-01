-- Remove only the ownerless Module 08 fixture. Leave Storage objects and categories alone.
create temp table rg_scope on commit drop as
select o.id,iso,n from (values @scope) c(iso,handle,country,n)
join public.organizations o on o.id=('de080001-0000-4000-8000-'||left(md5(iso),12))::uuid
and o.slug=c.handle and o.country=c.country and o.is_demo and o.created_by is null;
create temp table rg_remove on commit drop as
select l.id,l.organization_id from rg_scope s cross join lateral generate_series(1,s.n) lot
join public.material_listings l on l.id=('de080002-0000-4'||lpad(lot::text,3,'0')||'-8000-'||left(md5(s.iso),12))::uuid
and l.organization_id=s.id and l.is_demo and l.created_by is null and right(l.slug,36)=l.id::text;
do $$ begin
 if exists(select from public.organization_members where organization_id in(select id from rg_scope))
 or exists(select from public.material_listings where organization_id in(select id from rg_scope) and id not in(select id from rg_remove))
 or exists(select from public.listing_images where listing_id in(select id from rg_remove) and path not like 'demo/v1/%')
 then raise exception 'Unexpected dependencies. Cleanup cancelled.'; end if;
end $$;
delete from public.material_listings where is_demo and created_by is null and id in(select id from rg_remove);
-- Include deletion events emitted by the existing AFTER trigger.
delete from public.organization_activity a using rg_remove r where a.organization_id=r.organization_id
 and a.entity_type='listing' and a.entity_id=r.id;
delete from public.organization_activity a using rg_scope s where a.organization_id=s.id
 and a.entity_type='organization' and a.entity_id=s.id and a.event_type='organization_updated';
delete from public.organizations where is_demo and created_by is null and id in(select id from rg_scope);
commit;
