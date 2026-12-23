-- Run once on the hosted project (the extensions do not exist in the local test database).
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('cleanup-frames', '17 * * * *', $$
  select net.http_post(
    url := 'https://unaznmtcxqzbdlsqwimc.supabase.co/functions/v1/cleanup-frames',
    headers := '{"content-type": "application/json"}'::jsonb, body := '{}'::jsonb)
$$);
