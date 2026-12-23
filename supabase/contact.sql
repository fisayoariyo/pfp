-- Run after community.sql. Inquiry attachments remain private.
insert into storage.buckets (id, name, public)
values ('portfolio-contact-private', 'portfolio-contact-private', false)
on conflict (id) do nothing;

create table if not exists public.portfolio_inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  intent text not null,
  budget text not null default '',
  message text not null default '',
  reference_url text not null default '',
  voice_path text,
  reference_path text,
  reference_name text,
  created_at timestamptz not null default now()
);
alter table public.portfolio_inquiries enable row level security;
revoke all on public.portfolio_inquiries from anon, authenticated;
grant select, insert, update, delete on public.portfolio_inquiries to service_role;
