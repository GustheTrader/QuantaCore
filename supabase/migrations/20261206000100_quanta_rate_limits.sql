-- Sliding-window request limits for self-hosted edge functions that have no
-- Upstash Redis (e.g. QuantaCore on Zo). Only the service role may call it;
-- the table has RLS on and no policies, so clients cannot read or write it.
create table if not exists public.quanta_rate_limits (
  bucket text not null,
  hit_at timestamptz not null default now()
);
create index if not exists quanta_rate_limits_bucket_hit_at on public.quanta_rate_limits (bucket, hit_at);
alter table public.quanta_rate_limits enable row level security;

create or replace function public.quanta_rate_hit(p_bucket text, p_window_seconds integer, p_limit integer)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  hits integer;
  oldest timestamptz;
  window_length interval := make_interval(secs => p_window_seconds);
begin
  -- Serialize hits per bucket so concurrent requests cannot both slip under the limit.
  perform pg_advisory_xact_lock(hashtext(p_bucket));
  delete from public.quanta_rate_limits where bucket = p_bucket and hit_at < now() - window_length;
  select count(*), min(hit_at) into hits, oldest from public.quanta_rate_limits where bucket = p_bucket;
  if hits >= p_limit then
    return json_build_object('success', false, 'reset', floor(extract(epoch from oldest + window_length) * 1000));
  end if;
  insert into public.quanta_rate_limits (bucket) values (p_bucket);
  return json_build_object('success', true, 'reset', floor(extract(epoch from coalesce(oldest, now()) + window_length) * 1000));
end;
$$;

revoke all on function public.quanta_rate_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.quanta_rate_hit(text, integer, integer) to service_role;
