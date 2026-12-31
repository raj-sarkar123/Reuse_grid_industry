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
