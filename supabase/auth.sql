-- Run after notes.sql and community.sql.
create table if not exists public.portfolio_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table if not exists public.portfolio_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  subscribed boolean not null default false
);
create table if not exists public.portfolio_auth_comments (
  id uuid primary key,
  user_id uuid not null references public.portfolio_profiles(user_id) on delete cascade,
  slug text not null references public.portfolio_notes(slug),
  name text not null,
  body text not null,
  parent_id uuid references public.portfolio_auth_comments(id),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists portfolio_auth_comments_slug_idx on public.portfolio_auth_comments(slug, created_at);
create table if not exists public.portfolio_auth_notification_jobs (
  id uuid primary key default gen_random_uuid(),
  slug text not null references public.portfolio_notes(slug),
  user_id uuid not null references public.portfolio_profiles(user_id) on delete cascade,
  status text not null default 'pending',
  next_attempt_at timestamptz not null default now(),
  lease_until timestamptz,
  unique (slug, user_id)
);
alter table public.portfolio_admins enable row level security;
alter table public.portfolio_profiles enable row level security;
alter table public.portfolio_auth_comments enable row level security;
alter table public.portfolio_auth_notification_jobs enable row level security;
revoke all on public.portfolio_admins, public.portfolio_profiles, public.portfolio_auth_comments,
  public.portfolio_auth_notification_jobs from anon, authenticated;
grant select, insert, update, delete on public.portfolio_admins, public.portfolio_profiles,
  public.portfolio_auth_comments, public.portfolio_auth_notification_jobs to service_role;

create or replace function public.queue_portfolio_notifications()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if new.published is not null then
    if tg_op = 'INSERT' then
      insert into portfolio_auth_notification_jobs (slug, user_id)
      select new.slug, user_id from portfolio_profiles where subscribed
      on conflict (slug, user_id) do nothing;
    elsif old.published is null then
      insert into portfolio_auth_notification_jobs (slug, user_id)
      select new.slug, user_id from portfolio_profiles where subscribed
      on conflict (slug, user_id) do nothing;
    end if;
  end if;
  return new;
end;
$$;
create or replace function public.claim_auth_portfolio_notifications(p_limit integer)
returns setof public.portfolio_auth_notification_jobs
language sql security invoker set search_path = public as $$
  with ready as (
    select id from portfolio_auth_notification_jobs
    where (status = 'pending' and next_attempt_at <= now())
       or (status = 'processing' and lease_until < now())
    order by next_attempt_at limit least(greatest(p_limit, 1), 50)
    for update skip locked
  )
  update portfolio_auth_notification_jobs j
  set status = 'processing', lease_until = now() + interval '10 minutes'
  from ready where j.id = ready.id returning j.*;
$$;
revoke all on function public.claim_auth_portfolio_notifications(integer) from public, anon, authenticated;
grant execute on function public.claim_auth_portfolio_notifications(integer) to service_role;
