-- Two users must never reach each other's data. Any failed check raises an error.
\set ON_ERROR_STOP on
create schema test;
create function test.check(ok boolean, what text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create function test.fails(sql text, what text, expected text default '') returns void language plpgsql as $$
begin
  begin execute sql; exception when others then
    if sqlerrm like '%' || expected || '%' then raise notice 'ok: %', what; return; end if;
    raise exception 'FAILED: % (got: %)', what, sqlerrm;
  end;
  raise exception 'FAILED (no error): %', what;
end $$;
grant usage on schema test to authenticated, anon; grant execute on all functions in schema test to authenticated, anon;

insert into private.settings values ('job_secret_sha256', encode(sha256('s3cret'), 'hex')) on conflict (key) do update set value = excluded.value;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000000a', 'a@test'), ('00000000-0000-0000-0000-00000000000b', 'b@test');
create temp table t (id uuid); grant all on t to authenticated;

set role authenticated;
select set_config('request.jwt.sub', '00000000-0000-0000-0000-00000000000a', false);
select test.check((select count(*) from profiles) = 1, 'profile is created and only own is visible');
insert into t select create_analysis('s3cret', 2, 100, 'both', 4300, null, null, 'kk', array[null, 1500]::int[]);
insert into equipment (name, source_type) values ('A lamp', 'led');
insert into storage.objects (bucket_id, name) select 'frames', storage_path from frames;
insert into feedback (analysis_id, source_id, is_correct) select id, 'key', true from t;
select test.check((select count(*) from frames) = 2, 'A sees own frames');
select test.fails($$select create_analysis('wrong', 99, 99, 'both', 4300, null, null, 'kk', array[1])$$, 'creating without the server secret', 'forbidden');
select test.fails($$insert into analyses (user_id, goal, camera_wb, language) values (auth.uid(), 'both', 4300, 'kk')$$, 'direct insert into analyses', 'permission denied');
select test.fails($$update analyses set status = 'done'$$, 'direct update of analyses', 'permission denied');
select test.fails($$insert into storage.objects (bucket_id, name) values ('frames', auth.uid() || '/x/y.jpg')$$, 'upload without a frame row', 'row-level security');
select test.fails($$select * from private.settings$$, 'reading private settings', 'permission denied');
select test.fails($$select expired_frame_paths()$$, 'cleanup function', 'permission denied');
select test.fails($$update techniques set status = 'verified'$$, 'editing techniques', 'permission denied');
select test.check((select count(*) from techniques) = 12, 'techniques are readable');

-- limits
select create_analysis('s3cret', 2, 100, 'both', 4300, null, null, 'kk', array[1]);
select test.fails($$select create_analysis('s3cret', 2, 100, 'both', 4300, null, null, 'kk', array[1])$$, 'third analysis of the day', 'daily_limit');
select test.fails($$select create_analysis('s3cret', 9, 2, 'both', 4300, null, null, 'kk', array[1])$$, 'monthly total', 'total_limit');
select test.check(claim_analysis('s3cret', (select id from t)), 'first claim');
select test.check(not claim_analysis('s3cret', (select id from t)), 'second claim is refused');
select fail_analysis('s3cret', (select id from t), 'ai', true);
select fail_analysis('s3cret', (select id from t), 'ai', true);
select create_analysis('s3cret', 2, 100, 'both', 4300, null, null, 'kk', array[1]);
select test.fails($$select create_analysis('s3cret', 2, 100, 'both', 4300, null, null, 'kk', array[1])$$, 'a failure refunds exactly one', 'daily_limit');

-- user B
select set_config('request.jwt.sub', '00000000-0000-0000-0000-00000000000b', false);
select test.check((select count(*) from analyses) = 0, 'B sees no analyses of A');
select test.check((select count(*) from frames) = 0, 'B sees no frames of A');
select test.check((select count(*) from storage.objects) = 0, 'B sees no files of A');
select test.check((select count(*) from equipment) = 0, 'B sees no equipment of A');
select test.check((select count(*) from feedback) = 0, 'B sees no feedback of A');
select test.check(not claim_analysis('s3cret', (select id from t)), 'B cannot claim a job of A');
select test.fails($$insert into feedback (analysis_id, source_id, is_correct) select id, 'rim', true from t$$, 'B cannot rate an analysis of A', 'row-level security');
select test.fails($$insert into equipment (user_id, name, source_type) values ('00000000-0000-0000-0000-00000000000a', 'x', 'led')$$, 'B cannot add equipment for A', 'row-level security');
delete from analyses; delete from storage.objects;
select delete_account('s3cret');
reset role;
select test.check((select count(*) from analyses) = 3, 'B deleted nothing of A');
select test.check((select count(*) from storage.objects) = 2, 'B deleted no files of A');
select test.check((select count(*) from auth.users) = 1, 'B deleted only own account');

-- not signed in
set role anon;
select set_config('request.jwt.sub', '', false);
select test.fails($$select * from analyses$$, 'anonymous read of analyses', 'permission denied');
select test.fails($$select create_analysis('s3cret', 9, 9, 'both', 4300, null, null, 'kk', array[1])$$, 'anonymous create', 'permission denied');
reset role;

-- cleanup
select test.check((select count(*) from expired_frame_paths()) = 0, 'live frames are kept');
update frames set expires_at = now() - interval '1 minute' where analysis_id = (select id from t);
select test.check((select count(*) from expired_frame_paths()) = 2, 'expired frames are found');
delete from analyses;
select test.check((select count(*) from expired_frame_paths()) = 2, 'files of deleted analyses are found');
