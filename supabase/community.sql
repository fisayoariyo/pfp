create table if not exists public.portfolio_readers (
  id uuid primary key,
  email text unique not null,
  name text not null,
  password_hash text not null,
  verified boolean not null default false,
  subscribed boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.portfolio_comments (
  id uuid primary key,
  reader_id uuid not null references public.portfolio_readers(id),
  slug text not null references public.portfolio_notes(slug),
  name text not null,
  body text not null,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists portfolio_comments_slug_idx on public.portfolio_comments(slug, created_at);
alter table public.portfolio_comments add column if not exists parent_id uuid references public.portfolio_comments(id);
create table if not exists public.portfolio_notification_jobs (
  id uuid primary key default gen_random_uuid(),
  slug text not null references public.portfolio_notes(slug),
  user_id uuid not null references public.portfolio_readers(id),
  status text not null default 'pending',
  next_attempt_at timestamptz not null default now(),
  lease_until timestamptz,
  unique (slug, user_id)
);
create table if not exists public.portfolio_rate_limits (
  key text primary key,
  count integer not null,
  expires_at timestamptz not null
);

alter table public.portfolio_readers enable row level security;
alter table public.portfolio_comments enable row level security;
alter table public.portfolio_notification_jobs enable row level security;
alter table public.portfolio_rate_limits enable row level security;
revoke all on public.portfolio_readers, public.portfolio_comments,
  public.portfolio_notification_jobs, public.portfolio_rate_limits from anon, authenticated;
grant select, insert, update, delete on public.portfolio_readers, public.portfolio_comments,
  public.portfolio_notification_jobs, public.portfolio_rate_limits to service_role;

create or replace function public.queue_portfolio_notifications()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if new.published is not null then
    if tg_op = 'INSERT' then
      insert into portfolio_notification_jobs (slug, user_id)
      select new.slug, id from portfolio_readers where verified and subscribed
      on conflict (slug, user_id) do nothing;
    elsif old.published is null then
      insert into portfolio_notification_jobs (slug, user_id)
      select new.slug, id from portfolio_readers where verified and subscribed
      on conflict (slug, user_id) do nothing;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists portfolio_note_notifications on public.portfolio_notes;
create trigger portfolio_note_notifications after insert or update of published on public.portfolio_notes
for each row execute function public.queue_portfolio_notifications();

create or replace function public.claim_portfolio_notifications(p_limit integer)
returns setof public.portfolio_notification_jobs
language sql security invoker set search_path = public as $$
  with ready as (
    select id from portfolio_notification_jobs
    where (status = 'pending' and next_attempt_at <= now())
       or (status = 'processing' and lease_until < now())
    order by next_attempt_at
    limit least(greatest(p_limit, 1), 50)
    for update skip locked
  )
  update portfolio_notification_jobs j
  set status = 'processing', lease_until = now() + interval '10 minutes'
  from ready where j.id = ready.id returning j.*;
$$;

create or replace function public.consume_portfolio_limit(p_key text, p_seconds integer)
returns integer language sql security invoker set search_path = public as $$
  insert into portfolio_rate_limits (key, count, expires_at)
  values (p_key, 1, now() + make_interval(secs => p_seconds))
  on conflict (key) do update set
    count = case when portfolio_rate_limits.expires_at <= now() then 1 else portfolio_rate_limits.count + 1 end,
    expires_at = case when portfolio_rate_limits.expires_at <= now() then now() + make_interval(secs => p_seconds) else portfolio_rate_limits.expires_at end
  returning count;
$$;
revoke all on function public.queue_portfolio_notifications() from public, anon, authenticated;
revoke all on function public.claim_portfolio_notifications(integer) from public, anon, authenticated;
revoke all on function public.consume_portfolio_limit(text, integer) from public, anon, authenticated;
grant execute on function public.queue_portfolio_notifications(),
  public.claim_portfolio_notifications(integer), public.consume_portfolio_limit(text, integer) to service_role;
