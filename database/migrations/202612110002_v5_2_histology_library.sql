-- MORPHORA V5.2: independent, curated Histology publishing.
-- Prerequisite: V5.1 migration with morphora_atlas_is_editor().
-- Run in the SAME Supabase project BEFORE deploying the V5.2 frontend/Worker.
begin;

create table if not exists public.morphora_histology_published (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  document jsonb not null,
  revision integer not null check (revision > 0),
  published_by uuid not null references auth.users(id),
  published_at timestamptz not null default now()
);
create table if not exists public.morphora_histology_drafts (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  document jsonb not null,
  base_revision integer not null default 0 check (base_revision >= 0),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now()
);
create table if not exists public.morphora_histology_revisions (
  id text not null,
  revision integer not null check (revision > 0),
  document jsonb not null,
  published_by uuid not null references auth.users(id),
  published_at timestamptz not null default now(),
  primary key (id, revision)
);
create index if not exists morphora_histology_revisions_idx on public.morphora_histology_revisions(id, revision desc);

alter table public.morphora_histology_published enable row level security;
alter table public.morphora_histology_drafts enable row level security;
alter table public.morphora_histology_revisions enable row level security;
revoke all on table public.morphora_histology_published from PUBLIC, anon, authenticated;
revoke all on table public.morphora_histology_drafts from PUBLIC, anon, authenticated;
revoke all on table public.morphora_histology_revisions from PUBLIC, anon, authenticated;
grant select on public.morphora_histology_published to anon, authenticated;
grant select on public.morphora_histology_drafts, public.morphora_histology_revisions to authenticated;

drop policy if exists morphora_histology_public_read on public.morphora_histology_published;
create policy morphora_histology_public_read on public.morphora_histology_published
for select to anon, authenticated using (true);
drop policy if exists morphora_histology_editor_drafts on public.morphora_histology_drafts;
create policy morphora_histology_editor_drafts on public.morphora_histology_drafts
for select to authenticated using ((select public.morphora_atlas_is_editor()));
drop policy if exists morphora_histology_editor_revisions on public.morphora_histology_revisions;
create policy morphora_histology_editor_revisions on public.morphora_histology_revisions
for select to authenticated using ((select public.morphora_atlas_is_editor()));

-- All data validation, authorization and mutations happen on the server.
-- R2 tile data is never uploaded through a browser or via these RPCs.
create or replace function public.morphora_histology_validate(p_id text, p_document jsonb, p_allow_incomplete boolean default false)
returns void language plpgsql set search_path = '' as $$
declare v_catalog jsonb; v_manifest jsonb; v_image jsonb; v_url text;
begin
  if p_id is null or p_id !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_id) > 65 then
    raise exception 'Invalid histology slide ID';
  end if;
  if p_document is null or jsonb_typeof(p_document) <> 'object' or
     pg_catalog.octet_length(p_document::text) > 200000 then
    raise exception 'Histology document must be a JSON object under 200KB';
  end if;
  v_catalog := p_document->'catalog'; v_manifest := p_document->'manifest';
  if jsonb_typeof(v_catalog) <> 'object' or jsonb_typeof(v_manifest) <> 'object' then
    raise exception 'Catalog entry and slide manifest are required';
  end if;
  if v_catalog->>'id' is distinct from p_id or v_manifest->>'id' is distinct from p_id then
    raise exception 'Slide IDs must match';
  end if;
  if v_catalog->>'manifest' is distinct from ('histology/slides/'||p_id||'.json') then
    raise exception 'Invalid manifest path';
  end if;
  if coalesce(v_catalog->>'status','') <> 'available' then
    raise exception 'Only available slides may be published';
  end if;
  if coalesce(v_catalog->'title'->>'es','') = '' or coalesce(v_catalog->'title'->>'en','') = '' then
    raise exception 'Both Spanish and English slide titles are required';
  end if;
  if coalesce(v_manifest->'title'->>'es','') = '' or coalesce(v_manifest->'title'->>'en','') = '' then
    raise exception 'Both Spanish and English manifest titles are required';
  end if;
  v_url := 'https://morphora-histology-gateway.martin-fuentesvet.workers.dev/slides/' || p_id || '/slide.dzi';
  if v_manifest #>> '{delivery,hosted,descriptorUrl}' is distinct from v_url or
     v_manifest #>> '{delivery,mode}' is distinct from 'hosted' then
    raise exception 'Hosted descriptor must use MORPHORA private gateway';
  end if;
  if coalesce(v_manifest #>> '{delivery,hosted,barcodeUrl}','') <> '' then
    raise exception 'Private barcode files are not supported in public manifests';
  end if;
  v_image := v_manifest->'image';
  if jsonb_typeof(v_image) <> 'object' or
     jsonb_typeof(v_image->'width') <> 'number' or jsonb_typeof(v_image->'height') <> 'number' or
     jsonb_typeof(v_image->'tileSize') <> 'number' then
    raise exception 'DZI image dimensions and tile size are required';
  end if;
  if (v_image->>'width')::numeric not between (case when p_allow_incomplete then 0 else 1 end) and 1000000 or
     (v_image->>'height')::numeric not between (case when p_allow_incomplete then 0 else 1 end) and 1000000 or
     (v_image->>'tileSize')::numeric not between 64 and 2048 then
    raise exception 'Invalid DZI image geometry';
  end if;
  if coalesce(v_manifest #>> '{source,slidePath}','') <> '' then
    raise exception 'Do not publish private local source paths';
  end if;
  if jsonb_typeof(v_manifest->'structures') <> 'array' then
    raise exception 'Structures must be an array';
  end if;
end;
$$;
revoke all on function public.morphora_histology_validate(text,jsonb,boolean) from PUBLIC, anon, authenticated;

create or replace function public.morphora_histology_save_draft(p_id text, p_document jsonb, p_expected_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_current integer; v_user uuid;
begin
  if not public.morphora_atlas_is_editor() then
    raise exception 'Editor privileges required' using errcode = '42501';
  end if;
  v_user := auth.uid();
  perform public.morphora_histology_validate(p_id,p_document,true);
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('histo:'||p_id,0));
  select revision into v_current from public.morphora_histology_published where id=p_id;
  v_current := coalesce(v_current,0);
  if p_expected_revision is distinct from v_current then
    raise exception 'Published slide changed; reload before saving' using errcode='40001';
  end if;
  insert into public.morphora_histology_drafts(id, document, base_revision, updated_by, updated_at)
    values (p_id,p_document,v_current,v_user,now())
  on conflict (id) do update set document=excluded.document, base_revision=excluded.base_revision,
    updated_by=excluded.updated_by, updated_at=now();
  return jsonb_build_object('id',p_id,'base_revision',v_current);
end;
$$;
revoke all on function public.morphora_histology_save_draft(text,jsonb,integer) from PUBLIC, anon, authenticated;
grant execute on function public.morphora_histology_save_draft(text,jsonb,integer) to authenticated;

create or replace function public.morphora_histology_publish(p_id text, p_expected_revision integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_current integer; v_draft record; v_next integer; v_user uuid;
begin
  if not public.morphora_atlas_is_editor() then
    raise exception 'Editor privileges required' using errcode='42501';
  end if;
  v_user:=auth.uid();
  if p_id is null or p_id !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'Invalid slide ID'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('histo:'||p_id,0));
  select revision into v_current from public.morphora_histology_published where id=p_id;
  v_current:=coalesce(v_current,0);
  select * into v_draft from public.morphora_histology_drafts where id=p_id;
  if not found or p_expected_revision is distinct from v_current or v_draft.base_revision <> v_current then
    raise exception 'Draft conflict; reload before publishing' using errcode='40001';
  end if;
  if v_draft.updated_by <> v_user then raise exception 'This draft belongs to another editor'; end if;
  perform public.morphora_histology_validate(p_id,v_draft.document,false);
  v_next:=v_current+1;
  insert into public.morphora_histology_published(id,document,revision,published_by,published_at)
    values(p_id,v_draft.document,v_next,v_user,now())
  on conflict (id) do update set document=excluded.document,revision=excluded.revision,
    published_by=excluded.published_by,published_at=excluded.published_at;
  insert into public.morphora_histology_revisions(id,revision,document,published_by)
    values(p_id,v_next,v_draft.document,v_user);
  delete from public.morphora_histology_drafts where id=p_id;
  return jsonb_build_object('id',p_id,'revision',v_next);
end;
$$;
revoke all on function public.morphora_histology_publish(text,integer) from PUBLIC, anon, authenticated;
grant execute on function public.morphora_histology_publish(text,integer) to authenticated;

create or replace function public.morphora_histology_rollback(
 p_id text,p_target_revision integer,p_expected_revision integer
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_current integer; v_doc jsonb; v_next integer;
begin
  if not public.morphora_atlas_is_editor() then
    raise exception 'Editor privileges required' using errcode='42501';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('histo:'||p_id,0));
  select revision into v_current from public.morphora_histology_published where id=p_id;
  if v_current is null or p_expected_revision is distinct from v_current then
    raise exception 'Published revision changed; reload' using errcode='40001';
  end if;
  select document into v_doc from public.morphora_histology_revisions
    where id=p_id and revision=p_target_revision;
  if not found then raise exception 'Revision not found'; end if;
  perform public.morphora_histology_validate(p_id,v_doc,false);
  v_next:=v_current+1;
  update public.morphora_histology_published set document=v_doc,revision=v_next,
    published_by=auth.uid(),published_at=now() where id=p_id;
  insert into public.morphora_histology_revisions(id,revision,document,published_by)
    values(p_id,v_next,v_doc,auth.uid());
  delete from public.morphora_histology_drafts where id=p_id;
  return jsonb_build_object('id',p_id,'revision',v_next,'restored_from',p_target_revision);
end;
$$;
revoke all on function public.morphora_histology_rollback(text,integer,integer) from PUBLIC, anon, authenticated;
grant execute on function public.morphora_histology_rollback(text,integer,integer) to authenticated;
commit;
