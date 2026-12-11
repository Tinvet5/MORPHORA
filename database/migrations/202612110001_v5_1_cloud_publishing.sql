-- MORPHORA V5.1 — curated cloud publishing for existing anatomical JSON files.
-- Run in the MORPHORA Supabase project's SQL Editor BEFORE deploying V5.1.
-- This migration does not change existing Auth, user data, or Histology tables.
-- Editor enrollment below is a ONE-TIME lookup by email; runtime authorization
-- always checks immutable auth.uid() against a whitelist of user UUIDs.
begin;

create table if not exists public.morphora_atlas_editors (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now()
);
create table if not exists public.morphora_atlas_drafts (
  path text primary key,
  content jsonb not null,
  base_revision integer not null default 0 check (base_revision >= 0),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now()
);
create table if not exists public.morphora_atlas_published (
  path text primary key,
  content jsonb not null,
  revision integer not null check (revision > 0),
  published_by uuid not null references auth.users(id),
  published_at timestamptz not null default now()
);
create table if not exists public.morphora_atlas_revisions (
  path text not null,
  revision integer not null check (revision > 0),
  content jsonb not null,
  published_by uuid not null references auth.users(id),
  published_at timestamptz not null default now(),
  primary key (path, revision)
);
create index if not exists morphora_atlas_revisions_recent_idx
  on public.morphora_atlas_revisions(path, revision desc);

-- Never expose editor membership or drafts to ordinary visitors.
alter table public.morphora_atlas_editors enable row level security;
alter table public.morphora_atlas_drafts enable row level security;
alter table public.morphora_atlas_published enable row level security;
alter table public.morphora_atlas_revisions enable row level security;
revoke all on table public.morphora_atlas_editors from PUBLIC, anon, authenticated;
revoke all on table public.morphora_atlas_drafts from PUBLIC, anon, authenticated;
revoke all on table public.morphora_atlas_published from PUBLIC, anon, authenticated;
revoke all on table public.morphora_atlas_revisions from PUBLIC, anon, authenticated;
grant select on public.morphora_atlas_published to anon, authenticated;
grant select on public.morphora_atlas_drafts, public.morphora_atlas_revisions to authenticated;

create or replace function public.morphora_atlas_is_editor()
returns boolean language sql stable security definer
set search_path = ''
as $$
 select (select auth.uid()) is not null and exists (
   select 1 from public.morphora_atlas_editors e
   where e.user_id = (select auth.uid())
 );
$$;
revoke all on function public.morphora_atlas_is_editor() from PUBLIC, anon, authenticated;
grant execute on function public.morphora_atlas_is_editor() to authenticated;

drop policy if exists morphora_atlas_published_read on public.morphora_atlas_published;
create policy morphora_atlas_published_read on public.morphora_atlas_published
for select to anon, authenticated using (true);
drop policy if exists morphora_atlas_draft_editor_read on public.morphora_atlas_drafts;
create policy morphora_atlas_draft_editor_read on public.morphora_atlas_drafts
for select to authenticated using ((select public.morphora_atlas_is_editor()));
drop policy if exists morphora_atlas_revisions_editor_read on public.morphora_atlas_revisions;
create policy morphora_atlas_revisions_editor_read on public.morphora_atlas_revisions
for select to authenticated using ((select public.morphora_atlas_is_editor()));

-- Validate content types, paths and key view fields server-side. This is a
-- structural guard; the Studio's full Models validator handles rich content.
create or replace function public.morphora_atlas_validate(p_path text, p_document jsonb)
returns void language plpgsql set search_path = '' as $$
declare
  v_id text;
  v_item jsonb;
  v_seen text[] := array[]::text[];
begin
  if p_path is null or p_path !~ '^data/(views|collections)/[a-z0-9]+(-[a-z0-9]+)*\.json$' then
    raise exception 'Unsupported atlas document path';
  end if;
  if p_document is null or jsonb_typeof(p_document) <> 'object' then
    raise exception 'Atlas document must be a JSON object';
  end if;
  if pg_catalog.octet_length(p_document::text) > 1500000 then
    raise exception 'Atlas document exceeds the 1.5MB size limit';
  end if;
  v_id := pg_catalog.replace(pg_catalog.split_part(p_path,'/',3),'.json','');
  if p_document->>'id' is distinct from v_id then
    raise exception 'Atlas document ID does not match path';
  end if;
  if p_path like 'data/views/%' then
    if jsonb_typeof(p_document->'image') <> 'object' or
       jsonb_typeof(p_document->'labels') <> 'array' then
      raise exception 'View requires an image object and labels array';
    end if;
    if jsonb_array_length(p_document->'labels') > 1200 then
      raise exception 'Too many labels';
    end if;
    for v_item in select value from jsonb_array_elements(p_document->'labels') loop
      if jsonb_typeof(v_item) <> 'object' or
         coalesce(v_item->>'id','') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or
         jsonb_typeof(v_item->'position') <> 'object' or
         jsonb_typeof(v_item->'position'->'x') <> 'number' or
         jsonb_typeof(v_item->'position'->'y') <> 'number' then
        raise exception 'Invalid label ID or position';
      end if;
      if (v_item->'position'->>'x')::numeric not between 0 and 1 or
         (v_item->'position'->>'y')::numeric not between 0 and 1 then
        raise exception 'Label coordinates must be normalized (0 to 1)';
      end if;
      if (v_item->>'id') = any(v_seen) then
        raise exception 'Duplicate label ID';
      end if;
      v_seen := array_append(v_seen, v_item->>'id');
    end loop;
  else
    if jsonb_typeof(p_document->'views') <> 'array' or
       jsonb_array_length(p_document->'views') > 500 then
      raise exception 'Collection requires a views array (maximum 500)';
    end if;
    for v_item in select value from jsonb_array_elements(p_document->'views') loop
      if jsonb_typeof(v_item) <> 'object' or
         coalesce(v_item->>'dataPath','') !~ '^data/views/[a-z0-9]+(-[a-z0-9]+)*\.json$' then
        raise exception 'Collection includes an invalid view dataPath';
      end if;
    end loop;
  end if;
end;
$$;
revoke all on function public.morphora_atlas_validate(text,jsonb) from PUBLIC, anon, authenticated;

create or replace function public.morphora_atlas_save_draft(
  p_path text, p_document jsonb, p_expected_revision integer
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_revision integer; v_user uuid;
begin
  if not public.morphora_atlas_is_editor() then raise exception 'Editor privileges required' using errcode = '42501'; end if;
  v_user := auth.uid();
  perform public.morphora_atlas_validate(p_path,p_document);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_path, 0));
  select revision into v_revision from public.morphora_atlas_published where path=p_path;
  v_revision := coalesce(v_revision,0);
  if p_expected_revision is distinct from v_revision then
    raise exception 'Published content changed; reload before saving draft' using errcode='40001';
  end if;
  insert into public.morphora_atlas_drafts(path,content,base_revision,updated_by,updated_at)
  values(p_path,p_document,v_revision,v_user,now())
  on conflict (path) do update set content=excluded.content, base_revision=excluded.base_revision,
    updated_by=excluded.updated_by, updated_at=now();
  return jsonb_build_object('path',p_path,'base_revision',v_revision);
end;
$$;
revoke all on function public.morphora_atlas_save_draft(text,jsonb,integer) from PUBLIC, anon, authenticated;
grant execute on function public.morphora_atlas_save_draft(text,jsonb,integer) to authenticated;

-- A single RPC publishes the view and (optionally) its collection manifest
-- in one database transaction. Revision checks reject stale Studio sessions.
create or replace function public.morphora_atlas_publish_batch(p_documents jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_doc jsonb; v_path text; v_expected integer; v_current integer;
  v_draft record; v_results jsonb := '[]'::jsonb; v_revision integer;
  v_seen text[] := array[]::text[]; v_user uuid;
begin
  if not public.morphora_atlas_is_editor() then raise exception 'Editor privileges required' using errcode='42501'; end if;
  v_user := auth.uid();
  if jsonb_typeof(p_documents) is distinct from 'array' then raise exception 'Documents must be an array'; end if;
  if jsonb_array_length(p_documents) < 1 or jsonb_array_length(p_documents) > 5 then
    raise exception 'Publish between 1 and 5 documents';
  end if;
  for v_doc in select value from jsonb_array_elements(p_documents) order by value->>'path' loop
    v_path := v_doc->>'path';
    if v_path is null or v_path !~ '^data/(views|collections)/[a-z0-9]+(-[a-z0-9]+)*\.json$' then
      raise exception 'Invalid publication path';
    end if;
    if v_path = any(v_seen) then raise exception 'Duplicate publication path'; end if;
    v_seen := array_append(v_seen,v_path);
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_path,0));
  end loop;
  -- Validate every revision before writing anything.
  for v_doc in select value from jsonb_array_elements(p_documents) loop
    v_path := v_doc->>'path';
    if jsonb_typeof(v_doc->'expected_revision') <> 'number' or
       (v_doc->>'expected_revision') !~ '^[0-9]{1,9}$' then
      raise exception 'Missing or invalid expected revision';
    end if;
    v_expected := (v_doc->>'expected_revision')::integer;
    select revision into v_current from public.morphora_atlas_published where path=v_path;
    v_current := coalesce(v_current,0);
    select * into v_draft from public.morphora_atlas_drafts where path=v_path;
    if not found or v_current <> v_expected or v_draft.base_revision <> v_current then
      raise exception 'Cloud draft conflict; reload before publishing' using errcode='40001';
    end if;
    if v_draft.updated_by <> v_user then raise exception 'Another editor owns this draft'; end if;
    perform public.morphora_atlas_validate(v_path,v_draft.content);
  end loop;
  for v_doc in select value from jsonb_array_elements(p_documents) loop
    v_path := v_doc->>'path';
    select * into v_draft from public.morphora_atlas_drafts where path=v_path;
    v_revision := (v_doc->>'expected_revision')::integer + 1;
    insert into public.morphora_atlas_published(path,content,revision,published_by,published_at)
      values(v_path,v_draft.content,v_revision,v_user,now())
      on conflict (path) do update set content=excluded.content, revision=excluded.revision,
      published_by=excluded.published_by, published_at=excluded.published_at;
    insert into public.morphora_atlas_revisions(path,revision,content,published_by)
      values(v_path,v_revision,v_draft.content,v_user);
    delete from public.morphora_atlas_drafts where path=v_path;
    v_results := v_results || jsonb_build_array(jsonb_build_object('path',v_path,'revision',v_revision));
  end loop;
  return v_results;
end;
$$;
revoke all on function public.morphora_atlas_publish_batch(jsonb) from PUBLIC, anon, authenticated;
grant execute on function public.morphora_atlas_publish_batch(jsonb) to authenticated;

-- Rollback is a new publication of an earlier snapshot, not deletion of audit history.
create or replace function public.morphora_atlas_rollback(
  p_path text, p_target_revision integer, p_expected_revision integer
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_current integer; v_content jsonb; v_new integer;
begin
  if not public.morphora_atlas_is_editor() then raise exception 'Editor privileges required' using errcode='42501'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_path,0));
  select revision into v_current from public.morphora_atlas_published where path=p_path;
  if v_current is null or v_current <> p_expected_revision then
    raise exception 'The published revision changed; reload' using errcode='40001';
  end if;
  select content into v_content from public.morphora_atlas_revisions
   where path=p_path and revision=p_target_revision;
  if not found then raise exception 'Target revision not found'; end if;
  v_new := v_current + 1;
  perform public.morphora_atlas_validate(p_path,v_content);
  update public.morphora_atlas_published set content=v_content,revision=v_new,
    published_by=auth.uid(),published_at=now() where path=p_path;
  insert into public.morphora_atlas_revisions(path,revision,content,published_by)
    values(p_path,v_new,v_content,auth.uid());
  delete from public.morphora_atlas_drafts where path=p_path;
  return jsonb_build_object('path',p_path,'revision',v_new,'restored_from',p_target_revision);
end;
$$;
revoke all on function public.morphora_atlas_rollback(text,integer,integer) from PUBLIC, anon, authenticated;
grant execute on function public.morphora_atlas_rollback(text,integer,integer) to authenticated;

-- Grant access to the pre-existing MORPHORA admin account, if present.
-- If not present, create/confirm the account FIRST and rerun the migration;
-- it deliberately stops instead of silently leaving Studio unmanageable.
insert into public.morphora_atlas_editors(user_id)
select id from auth.users where lower(email) = 'admin@morphora.cl'
on conflict (user_id) do nothing;
do $$ begin
  if not exists (select 1 from public.morphora_atlas_editors) then
    raise exception 'No editor was enrolled. Confirm admin@morphora.cl exists, then rerun this migration.';
  end if;
end $$;
commit;
