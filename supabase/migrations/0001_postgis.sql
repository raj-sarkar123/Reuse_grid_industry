-- Module 01 baseline for a fresh Supabase project. Run manually.
-- Future company headquarters and listing pickup points each need
-- their own geography(Point,4326) column and GiST index.
-- Add RLS and ownership policies in the same migration as each table.
begin;
create schema if not exists extensions;
create extension if not exists postgis with schema extensions;
commit;
