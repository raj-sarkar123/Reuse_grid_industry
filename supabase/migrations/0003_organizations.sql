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

