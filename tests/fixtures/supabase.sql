-- In-memory PostgreSQL harness only. Never apply to Supabase.
create role anon;
create role authenticated;
create schema auth;
create schema storage;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
create table auth.sessions(id uuid primary key,user_id uuid,not_after timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.actor',true)::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('session_id',auth.uid()) $$;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));
alter table storage.objects enable row level security;
grant usage on schema storage,auth to anon,authenticated;
grant select,insert,update,delete on storage.objects to anon,authenticated;
