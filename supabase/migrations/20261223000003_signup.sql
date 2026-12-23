-- Accounts are created by the signup edge function, because the project has no
-- mail server of its own: the built-in one sends only a few letters per hour.
-- The daily cap keeps a script from filling the project with accounts.
create function public.allow_signup(p_secret text) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when p_secret is null or not exists (
      select 1 from private.settings
      where key = 'job_secret_sha256' and value = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex')
    ) then 'forbidden'
    when (select count(*) from auth.users where created_at > now() - interval '1 day') >= 50 then 'too_many'
    else 'ok'
  end
$$;
revoke execute on function public.allow_signup(text) from public, anon, authenticated;
grant execute on function public.allow_signup(text) to service_role;
