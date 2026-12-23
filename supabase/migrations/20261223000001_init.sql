-- Kino Light: tables, row level security, and the functions the server calls.
-- The app never holds a service key: every write that matters goes through a
-- security definer function that checks both the signed-in user and JOB_SECRET.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.settings (key text primary key, value text not null);

create table private.daily_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  used integer not null,
  primary key (user_id, day)
);
-- Not tied to users, so deleting an account does not give the quota back.
create table private.monthly_total (month date primary key, used integer not null);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  language text not null default 'kk' check (language in ('kk', 'ru')),
  created_at timestamptz not null default now()
);

create table public.equipment (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  source_type text not null check (source_type in ('led','tungsten','hmi','fluorescent','daylight','flame','unknown')),
  power_w numeric check (power_w > 0),
  cct_min numeric check (cct_min between 1000 and 20000),
  cct_max numeric check (cct_max between 1000 and 20000),
  lux_1m numeric check (lux_1m > 0),
  quantity integer not null default 1 check (quantity between 1 and 99),
  modifiers text[] not null default '{}' check (cardinality(modifiers) <= 20),
  created_at timestamptz not null default now(),
  check (cct_min <= cct_max)
);
create index on public.equipment (user_id);

create table public.analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'queued' check (status in ('queued','analyzing','checking','done','failed')),
  goal text not null check (goal in ('shoot','ai','both')),
  camera_wb integer not null check (camera_wb in (3200, 4300, 5600)),
  room jsonb,
  equipment_snapshot jsonb,
  language text not null check (language in ('kk', 'ru')),
  ai_raw jsonb,
  result jsonb,
  error_code text,
  model text,
  input_tokens integer,
  output_tokens integer,
  cost_usd numeric,
  created_at timestamptz not null default now(),
  started_at timestamptz
);
create index on public.analyses (user_id, created_at desc);

create table public.frames (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references public.analyses (id) on delete cascade,
  storage_path text not null unique,
  timecode_ms integer,
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index on public.frames (analysis_id);
create index on public.frames (expires_at);

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  analysis_id uuid not null references public.analyses (id) on delete cascade,
  source_id text not null check (char_length(source_id) <= 100),
  is_correct boolean not null,
  comment text check (char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  unique (analysis_id, source_id)
);

-- Text fields are {"kk": "...", "ru": "..."}; null means "TODO: гафер".
create table public.techniques (
  id text primary key,
  name_kk text not null,
  name_ru text not null,
  credited_to jsonb,
  role jsonb,
  source_url text,
  visual_signs jsonb,
  setup jsonb,
  kelvin_note jsonb,
  contrast_note jsonb,
  equipment jsonb,
  budget_version jsonb,
  safety_note jsonb,
  status text not null default 'draft' check (status in ('draft', 'verified')),
  verified_by text
);

-- Row level security ---------------------------------------------------------

alter table private.settings enable row level security;
alter table private.daily_usage enable row level security;
alter table private.monthly_total enable row level security;
alter table public.profiles enable row level security;
alter table public.equipment enable row level security;
alter table public.analyses enable row level security;
alter table public.frames enable row level security;
alter table public.feedback enable row level security;
alter table public.techniques enable row level security;

revoke all on public.profiles, public.equipment, public.analyses, public.frames, public.feedback, public.techniques
  from anon, authenticated;

grant select, update (language) on public.profiles to authenticated;
create policy "own profile: read" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own profile: update" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

grant select, insert, update, delete on public.equipment to authenticated;
create policy "own equipment" on public.equipment for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Read only: rows are written by the functions below.
grant select, delete on public.analyses to authenticated;
create policy "own analyses: read" on public.analyses for select to authenticated using (user_id = (select auth.uid()));
create policy "own analyses: delete" on public.analyses for delete to authenticated using (user_id = (select auth.uid()));

grant select on public.frames to authenticated;
create policy "own frames: read" on public.frames for select to authenticated
  using (exists (select 1 from public.analyses a where a.id = analysis_id and a.user_id = (select auth.uid())));

grant select, insert, update (is_correct, comment) on public.feedback to authenticated;
create policy "own feedback: read" on public.feedback for select to authenticated
  using (exists (select 1 from public.analyses a where a.id = analysis_id and a.user_id = (select auth.uid())));
create policy "own feedback: insert" on public.feedback for insert to authenticated
  with check (exists (select 1 from public.analyses a where a.id = analysis_id and a.user_id = (select auth.uid())));
create policy "own feedback: update" on public.feedback for update to authenticated
  using (exists (select 1 from public.analyses a where a.id = analysis_id and a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.analyses a where a.id = analysis_id and a.user_id = (select auth.uid())));

grant select on public.techniques to anon, authenticated;
create policy "techniques: read" on public.techniques for select to anon, authenticated using (true);

-- New users and limits on user-owned rows ------------------------------------

create function private.on_user_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger kino_on_user_created after insert on auth.users
  for each row execute function private.on_user_created();

create function private.limit_equipment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.equipment where user_id = new.user_id) >= 100 then
    raise exception 'equipment_limit';
  end if;
  return new;
end $$;
create trigger limit_equipment before insert on public.equipment
  for each row execute function private.limit_equipment();

-- Functions for the server ---------------------------------------------------

create function private.assert_server(p_secret text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_secret is null or not exists (
    select 1 from private.settings
    where key = 'job_secret_sha256' and value = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex')
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end $$;

-- Checks both limits and creates the analysis with its frame rows in one transaction.
create function public.create_analysis(
  p_secret text, p_daily_limit integer, p_monthly_total integer,
  p_goal text, p_camera_wb integer, p_room jsonb, p_equipment jsonb, p_language text, p_timecodes integer[]
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_id uuid := gen_random_uuid();
  v_frame uuid;
  v_timecode integer;
begin
  perform private.assert_server(p_secret);
  if cardinality(p_timecodes) not between 1 and 3 then raise exception 'bad_frame_count'; end if;
  if p_daily_limit < 1 then raise exception 'daily_limit'; end if;
  if p_monthly_total < 1 then raise exception 'total_limit'; end if;

  insert into private.daily_usage as u (user_id, day, used) values (v_user, current_date, 1)
    on conflict (user_id, day) do update set used = u.used + 1 where u.used < p_daily_limit;
  if not found then raise exception 'daily_limit'; end if;

  insert into private.monthly_total as t (month, used) values (date_trunc('month', current_date)::date, 1)
    on conflict (month) do update set used = t.used + 1 where t.used < p_monthly_total;
  if not found then raise exception 'total_limit'; end if;

  insert into public.analyses (id, user_id, goal, camera_wb, room, equipment_snapshot, language)
    values (v_id, v_user, p_goal, p_camera_wb, p_room, p_equipment, p_language);
  foreach v_timecode in array p_timecodes loop
    v_frame := gen_random_uuid();
    insert into public.frames (id, analysis_id, storage_path, timecode_ms)
      values (v_frame, v_id, v_user || '/' || v_id || '/' || v_frame || '.jpg', v_timecode);
  end loop;
  return v_id;
end $$;

-- Only one caller can move a job out of the queue.
create function public.claim_analysis(p_secret text, p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_server(p_secret);
  update public.analyses set status = 'analyzing', started_at = now()
    where id = p_id and user_id = auth.uid() and status = 'queued';
  return found;
end $$;

create function public.mark_checking(p_secret text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_server(p_secret);
  update public.analyses set status = 'checking' where id = p_id and user_id = auth.uid() and status = 'analyzing';
end $$;

create function public.finish_analysis(
  p_secret text, p_id uuid, p_ai_raw jsonb, p_result jsonb,
  p_model text, p_input_tokens integer, p_output_tokens integer, p_cost_usd numeric
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_server(p_secret);
  update public.analyses set status = 'done', ai_raw = p_ai_raw, result = p_result, model = p_model,
      input_tokens = p_input_tokens, output_tokens = p_output_tokens, cost_usd = p_cost_usd
    where id = p_id and user_id = auth.uid() and status in ('analyzing', 'checking');
end $$;

-- Fails a job once and gives the daily attempt back. The monthly total is about
-- money already spent, so it is returned only when the AI was never called.
create function public.fail_analysis(p_secret text, p_id uuid, p_error text, p_ai_called boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_created timestamptz;
begin
  perform private.assert_server(p_secret);
  update public.analyses set status = 'failed', error_code = p_error
    where id = p_id and user_id = auth.uid() and status in ('queued', 'analyzing', 'checking')
    returning created_at into v_created;
  if not found then return; end if;
  update private.daily_usage set used = greatest(0, used - 1) where user_id = auth.uid() and day = v_created::date;
  if not p_ai_called then
    update private.monthly_total set used = greatest(0, used - 1) where month = date_trunc('month', v_created)::date;
  end if;
end $$;

create function public.save_adapted(p_secret text, p_id uuid, p_result jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_server(p_secret);
  update public.analyses set result = p_result where id = p_id and user_id = auth.uid() and status = 'done';
end $$;

-- Everything the user owns goes with it by cascade; the server removes the files first.
create function public.delete_account(p_secret text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.assert_server(p_secret);
  delete from auth.users where id = auth.uid();
end $$;

-- Files without a live frame row: expired, or left behind by a deleted analysis.
create function public.expired_frame_paths() returns setof text
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id = 'frames' and not exists (
    select 1 from public.frames f where f.storage_path = o.name and f.expires_at > now()
  ) limit 1000
$$;

revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function
  public.create_analysis(text, integer, integer, text, integer, jsonb, jsonb, text, integer[]),
  public.claim_analysis(text, uuid),
  public.mark_checking(text, uuid),
  public.finish_analysis(text, uuid, jsonb, jsonb, text, integer, integer, numeric),
  public.fail_analysis(text, uuid, text, boolean),
  public.save_adapted(text, uuid, jsonb),
  public.delete_account(text)
  to authenticated;
grant execute on function public.expired_frame_paths() to service_role;
grant select, delete on public.frames to service_role;

-- Private storage ------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('frames', 'frames', false, 4194304, array['image/jpeg']);

-- A file can only be stored for a frame row that exists and has not expired.
create policy "own frames: upload" on storage.objects for insert to authenticated with check (
  bucket_id = 'frames' and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (select 1 from public.frames f where f.storage_path = name and f.expires_at > now())
);
create policy "own frames: read" on storage.objects for select to authenticated using (
  bucket_id = 'frames' and (storage.foldername(name))[1] = (select auth.uid())::text
);
create policy "own frames: delete" on storage.objects for delete to authenticated using (
  bucket_id = 'frames' and (storage.foldername(name))[1] = (select auth.uid())::text
);
