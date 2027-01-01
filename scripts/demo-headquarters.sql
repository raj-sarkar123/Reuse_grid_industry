-- Optional Explore opt-in for the synthetic Module 08 companies only.
update public.organizations o set publish_headquarters=true
from (values @scope) c(iso,handle,country,n)
where o.id=('de080001-0000-4000-8000-'||left(md5(iso),12))::uuid
and o.slug=c.handle and o.country=c.country and o.is_demo and o.created_by is null
and not o.publish_headquarters
and not exists (select from public.organization_members m where m.organization_id=o.id);
commit;
