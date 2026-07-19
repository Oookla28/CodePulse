-- Multi-platform bindings, AI reasoning persistence, and signup username preflight.

alter table public.profiles
  add column if not exists atcoder_handle text not null default '',
  add column if not exists luogu_handle text not null default '',
  add column if not exists pta_handle text not null default '';

alter table public.ai_workspaces
  add column if not exists reasoning text not null default '';

create or replace function public.username_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    candidate ~ '^[A-Za-z0-9_]{3,24}$'
    and not exists (
      select 1 from public.profiles p
      where lower(p.username::text) = lower(candidate)
    );
$$;

revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;
