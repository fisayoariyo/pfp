create table if not exists public.portfolio_notes (
  slug text primary key,
  published jsonb,
  draft jsonb,
  updated_at timestamptz not null default now()
);

alter table public.portfolio_notes enable row level security;
revoke all on public.portfolio_notes from anon, authenticated;
grant select, insert, update on public.portfolio_notes to service_role;

create or replace function public.save_portfolio_note(p_slug text, p_piece jsonb, p_publish boolean)
returns void
language sql
security invoker
set search_path = public
as $$
  insert into public.portfolio_notes (slug, published, draft, updated_at)
  values (
    p_slug,
    case when p_publish then p_piece else null end,
    case when p_publish then null else p_piece end,
    now()
  )
  on conflict (slug) do update set
    published = case when p_publish then p_piece else portfolio_notes.published end,
    draft = case when p_publish then null else p_piece end,
    updated_at = now();
$$;

revoke all on function public.save_portfolio_note(text, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.save_portfolio_note(text, jsonb, boolean) to service_role;
