-- Module 09. Apply after 0012. No existing company is enrolled automatically.
begin;
-- Keep one company per user and one owner per company. Membership remains admin-managed.
alter table public.organization_members drop constraint organization_members_organization_id_key,
 drop constraint organization_members_role_check,
 add constraint organization_members_role_check check(role in ('owner','member'));
create unique index organization_single_owner on public.organization_members(organization_id) where role='owner';
alter policy organization_self on public.organizations using (
 exists(select from public.organization_members m where m.organization_id=id and m.user_id=(select auth.uid()) and m.role='owner'));
alter policy activity_member_read on public.organization_activity using (
 organization_id in (select organization_id from public.organization_members where user_id=(select auth.uid()) and role='owner'));

-- Operational pickup details stay owner-only when a second member joins.
create or replace function public.listing_detail(target uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select (to_jsonb(l)-'created_by'-'pickup_location'-'public_pickup_location') || jsonb_build_object(
   'latitude',extensions.st_y(pin.geom),'longitude',extensions.st_x(pin.geom),
   'category',c.name,'company',public.public_company(l.organization_id),
   'photos',coalesce((select jsonb_agg(i.id order by i.position) from public.listing_images i where i.listing_id=l.id),'[]'::jsonb))
 from public.material_listings l join public.material_categories c on c.id=l.category_id
 cross join lateral (select exists(select 1 from public.organization_members m
   where m.organization_id=l.organization_id and m.role='owner' and m.user_id=auth.uid() and public.has_active_session()) as mine) viewer
 cross join lateral (select (case when viewer.mine then l.pickup_location else l.public_pickup_location end)::extensions.geometry as geom) pin
 where l.id=target and l.version>0 and (l.status='available' or viewer.mine)
$$;

create table public.conversations(
 id uuid primary key default gen_random_uuid(),
 -- The immutable snapshot includes the original ID even after a seller deletes the listing.
 listing_id uuid references public.material_listings(id) on delete set null,
 material jsonb not null check(material ? 'id' and (listing_id is null or listing_id=(material->>'id')::uuid)),
 buyer_organization_id uuid not null references public.organizations(id),
 seller_organization_id uuid not null references public.organizations(id),
 subject text not null check(char_length(subject) between 1 and 160 and subject ~ '[^[:space:]]'),
 status text not null default 'open' check(status in ('open','closed','archived')),
 last_seq bigint not null default 0,
 last_message_at timestamptz not null default now(),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(buyer_organization_id<>seller_organization_id),
 unique(listing_id,buyer_organization_id,seller_organization_id)
);
create index conversations_buyer on public.conversations(buyer_organization_id,last_message_at desc);
create index conversations_seller on public.conversations(seller_organization_id,last_message_at desc);
create index conversations_recent on public.conversations(last_message_at desc,id desc);

create table public.conversation_members(
 conversation_id uuid not null references public.conversations(id),
 organization_id uuid not null references public.organizations(id),
 joined_at timestamptz not null default now(),
 last_read_at timestamptz,
 read_seq bigint not null default 0,
 peer_read_seq bigint not null default 0,
 unread integer not null default 0 check(unread>=0),
 activity timestamptz not null default now(),
 primary key(conversation_id,organization_id)
);
create index inbox_order on public.conversation_members(organization_id,activity desc,conversation_id desc) include(unread);
create function public.check_chat_member() returns trigger language plpgsql set search_path='' as $$
begin
 if not exists(select from public.conversations c where c.id=new.conversation_id and
   new.organization_id in (c.buyer_organization_id,c.seller_organization_id)) then
   raise exception 'Invalid participant' using errcode='23514';
 end if;
 return new;
end $$;
create trigger participant_guard before insert or update of organization_id,conversation_id on public.conversation_members
 for each row execute function public.check_chat_member();

create table public.messages(
 id uuid primary key default gen_random_uuid(),
 conversation_id uuid not null,
 seq bigint not null check(seq>0),
 sender_organization_id uuid not null,
 sender_user_id uuid not null references auth.users(id),
 request_id uuid not null,
 body text not null check(char_length(body) between 1 and 5000 and body ~ '[^[:space:]]'),
 subject text check(char_length(subject) between 1 and 160 and subject ~ '[^[:space:]]'),
 quantity numeric check(quantity>0 and quantity<=999999999999 and scale(quantity)<=4),
 unit text,
 created_at timestamptz not null default clock_timestamp(),
 foreign key(conversation_id,sender_organization_id) references public.conversation_members(conversation_id,organization_id),
 unique(conversation_id,seq),unique(sender_user_id,request_id)
);
create index message_actor_time on public.messages(sender_user_id,created_at desc);
create index message_company on public.messages(sender_organization_id,created_at desc);
create index message_time on public.messages(created_at desc);

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
revoke all on public.conversations,public.conversation_members,public.messages from public,anon,authenticated;
grant select on public.conversations,public.conversation_members,public.messages to authenticated;

create function public.chat_org() returns uuid language sql stable security definer set search_path='' as $$
 select m.organization_id from public.organization_members m join auth.users u on u.id=m.user_id
 where m.user_id=auth.uid() and u.email_confirmed_at is not null and public.has_active_session()
$$;
create policy own_inbox on public.conversation_members for select to authenticated using(organization_id=(select public.chat_org()));
create policy participant_threads on public.conversations for select to authenticated using(
 (select public.chat_org()) in (buyer_organization_id,seller_organization_id));
create policy participant_messages on public.messages for select to authenticated using(
 exists(select from public.conversation_members m where m.conversation_id=messages.conversation_id
 and m.organization_id=(select public.chat_org())));

-- Only public, available fields may enter a snapshot. Internal helper, never granted to clients.
create function public.chat_material(l public.material_listings) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',l.id,'title',l.title,'slug',l.slug,'category',c.name,'seller',o.name,
 'sellerId',o.id,'quantity',l.quantity,'unit',l.unit,'price',l.price,'currency',l.currency,'pricing_type',l.pricing_type,
 'image',case when i.id is not null then '/api/listing-image/'||o.id||'/'||l.id||'/'||i.id||'?thumb' end)
 from public.material_categories c join public.organizations o on o.id=l.organization_id
 left join public.listing_images i on i.listing_id=l.id and i.position=0 where c.id=l.category_id and l.status='available'
$$;

create function public.chat_send(request_id uuid,body text,listing uuid default null,thread uuid default null,
 subject text default null,quantity numeric default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare
 org uuid:=public.chat_org(); actor uuid:=auth.uid(); l public.material_listings; c public.conversations;
 stamp timestamptz; prior uuid; title text:=regexp_replace(subject,'^[[:space:]]+|[[:space:]]+$','','g');
 content text:=regexp_replace(body,'^[[:space:]]+|[[:space:]]+$','','g');
begin
 if org is null then raise exception 'Company required' using errcode='42501'; end if;
 if request_id is null or (listing is null)=(thread is null) or coalesce(length(content),0) not between 1 and 5000
 or (listing is not null and coalesce(length(title),0) not between 1 and 160)
 or (listing is null and (subject is not null or quantity is not null))
 or (quantity is not null and (quantity<=0 or quantity>999999999999 or scale(quantity)>4)) then
 raise exception 'Invalid message' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,91));
 select m.conversation_id into prior from public.messages m where m.sender_user_id=actor and m.request_id=$1 and m.sender_organization_id=org;
 if prior is not null then
   if exists(select from public.conversations x join public.messages m on m.conversation_id=x.id
    where x.id=prior and m.sender_user_id=actor and m.request_id=$1 and m.body=content
    and m.subject is not distinct from title and m.quantity is not distinct from $6
    and (x.id=thread or x.listing_id=listing)) then return prior; end if;
   raise exception 'Request conflict' using errcode='22023';
 end if;
 -- Direct RPC callers also have a database backstop. The web tier applies configurable Upstash limits.
 if (select count(*) from public.messages m where m.sender_user_id=actor and m.created_at>clock_timestamp()-interval '1 minute'
   and (m.subject is not null)=(listing is not null)) >= (case when listing is null then 20 else 5 end)
 then raise exception 'Slow down' using errcode='P0429'; end if;
 if listing is not null then
   select * into l from public.material_listings where id=listing and status='available' and not is_demo for share;
   if not found or l.organization_id=org or not exists(select from public.organization_members where organization_id=l.organization_id)
    then raise exception 'Ineligible listing' using errcode='P0409'; end if;
   insert into public.conversations(listing_id,buyer_organization_id,seller_organization_id,subject,material)
    values(l.id,org,l.organization_id,title,public.chat_material(l))
    on conflict(listing_id,buyer_organization_id,seller_organization_id) do nothing;
   select * into c from public.conversations x where x.listing_id=l.id and x.buyer_organization_id=org
    and x.seller_organization_id=l.organization_id for update;
   insert into public.conversation_members(conversation_id,organization_id) values(c.id,org),(c.id,l.organization_id) on conflict do nothing;
 else
   select * into c from public.conversations x where x.id=thread and org in (x.buyer_organization_id,x.seller_organization_id) for update;
 end if;
 if c.id is null then raise exception 'Not found' using errcode='42501'; end if;
 if c.status='archived' or c.listing_id is null or (listing is null and c.status<>'open')
 then raise exception 'Read only' using errcode='P0410'; end if;
 stamp:=clock_timestamp();
 insert into public.messages(conversation_id,seq,sender_organization_id,sender_user_id,request_id,body,subject,quantity,unit,created_at)
 values(c.id,c.last_seq+1,org,actor,$1,content,title,$6,l.unit,stamp);
 update public.conversations set last_seq=c.last_seq+1,last_message_at=stamp,updated_at=stamp,status='open' where id=c.id;
 update public.conversation_members set activity=stamp,unread=unread+case when organization_id=org then 0 else 1 end where conversation_id=c.id;
 return c.id;
end $$;

-- Serialize with sends and advance only through a sequence the client actually displayed.
create function public.chat_read(thread uuid,seen bigint) returns void language plpgsql security definer set search_path='' as $$
declare org uuid:=public.chat_org(); top_seq bigint;
begin
 select last_seq into top_seq from public.conversations where id=thread and org in (buyer_organization_id,seller_organization_id) for update;
 if top_seq is null or seen is null or seen not between 1 and top_seq then raise exception 'Not found' using errcode='42501'; end if;
 update public.conversation_members set last_read_at=clock_timestamp(),read_seq=seen,
 unread=(select count(*) from public.messages where conversation_id=thread and seq>seen and sender_organization_id<>org)
 where conversation_id=thread and organization_id=org and read_seq<seen;
 if found then update public.conversation_members set peer_read_seq=seen where conversation_id=thread and organization_id<>org; end if;
end $$;

create function public.chat_unread() returns bigint language sql stable security invoker set search_path='' as $$
 select coalesce(sum(unread),0) from public.conversation_members where organization_id=(select public.chat_org())
$$;

create function public.chat_inbox(search text default '',before_time timestamptz default null,before_id uuid default null)
returns jsonb language sql stable security definer set search_path='' as $$
 with viewer as (select public.chat_org() as org), page as (
 select c.id,c.subject,case when c.listing_id is null then 'archived' else c.status end as status,
 c.material->>'title' as title,m.activity,m.unread,o.name,o.id as company,
 case when o.logo_path is not null then o.updated_at end as logo,left(msg.body,130) as preview
 from viewer v join public.conversation_members m on m.organization_id=v.org
 join public.conversations c on c.id=m.conversation_id
 join public.organizations o on o.id=case when c.buyer_organization_id=v.org then c.seller_organization_id else c.buyer_organization_id end
 join public.messages msg on msg.conversation_id=c.id and msg.seq=c.last_seq
 where (before_time is null or (m.activity,c.id)<(before_time,before_id))
 and length(search)<=100 and (search='' or strpos(lower(o.name),lower(search))>0 or strpos(lower(c.material->>'title'),lower(search))>0)
 order by m.activity desc,c.id desc limit 21)
 select coalesce(jsonb_agg(page order by activity desc,id desc),'[]') from page
$$;

create function public.chat_thread(thread uuid,older bigint default null,newer bigint default null)
returns jsonb language sql stable security definer set search_path='' as $$
 with viewer as (select public.chat_org() as org)
 select jsonb_build_object('id',c.id,'subject',c.subject,'name',o.name,'company',o.id,'mine',v.org,'ownName',me.name,
 'logo',case when o.logo_path is not null then o.updated_at end,'read',m.read_seq,'peerRead',m.peer_read_seq,'latest',c.last_seq,
 'status',case when c.listing_id is null then 'archived' else c.status end,
 'available',l.id is not null,'material',case when l.id is null then c.material else public.chat_material(l) end,
 'messages',(select coalesce(jsonb_agg(page order by seq),'[]') from (
 select id,seq,sender_organization_id as sender,body,subject,quantity,unit,created_at from public.messages
 where conversation_id=c.id and (older is null or seq<older) and (newer is null or seq>newer)
 order by case when newer is not null then seq end,seq desc limit 40) page))
 from viewer v join public.conversation_members m on m.organization_id=v.org and m.conversation_id=thread
 join public.conversations c on c.id=m.conversation_id
 join public.organizations me on me.id=v.org
 join public.organizations o on o.id=case when c.buyer_organization_id=v.org then c.seller_organization_id else c.buyer_organization_id end
 left join public.material_listings l on l.id=c.listing_id and l.status='available'
$$;
revoke all on function public.chat_material(public.material_listings),public.check_chat_member(),public.chat_org(),
 public.chat_send(uuid,text,uuid,uuid,text,numeric),public.chat_read(uuid,bigint),public.chat_unread(),
 public.chat_inbox(text,timestamptz,uuid),public.chat_thread(uuid,bigint,bigint) from public,anon,authenticated;
grant execute on function public.chat_org(),public.chat_send(uuid,text,uuid,uuid,text,numeric),public.chat_read(uuid,bigint),
 public.chat_unread(),public.chat_inbox(text,timestamptz,uuid),public.chat_thread(uuid,bigint,bigint) to authenticated;

-- Hosted Supabase supplies this publication. Local PostgreSQL test fixtures may omit it.
do $$ begin
 if exists(select from pg_publication where pubname='supabase_realtime' and not puballtables) then
   if not exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='messages')
    then alter publication supabase_realtime add table public.messages; end if;
   if not exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='conversation_members')
    then alter publication supabase_realtime add table public.conversation_members; end if;
 end if;
end $$;
commit;
