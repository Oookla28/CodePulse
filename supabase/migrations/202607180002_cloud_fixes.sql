-- Compatibility fixes for the CodePulse React service layer.

alter table public.profiles
  add column if not exists cf_handle text not null default '',
  add column if not exists nowcoder_handle text not null default '';

alter table public.custom_templates
  add column if not exists filename text not null default 'main.cpp',
  add column if not exists complexity text not null default '';

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_username text;
  generated_username text;
begin
  requested_username := trim(coalesce(new.raw_user_meta_data ->> 'username', ''));
  if requested_username !~ '^[A-Za-z0-9_]{3,24}$' then
    requested_username := null;
  end if;
  generated_username := left('user_' || replace(new.id::text, '-', ''), 24);

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    coalesce(requested_username, generated_username),
    nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 40), '')
  );
  return new;
end;
$$;

drop policy if exists follows_participants_read on public.follows;
create policy follows_read_authenticated on public.follows
for select to authenticated using (true);

create policy submissions_read_authenticated on public.submissions
for select to authenticated using (true);

-- Prevent duplicate accepted problems and make one-time local migration retry-safe.
delete from public.submissions newer
using public.submissions older
where newer.user_id = older.user_id
  and newer.platform = older.platform
  and newer.problem_key = older.problem_key
  and newer.created_at > older.created_at;

create unique index if not exists submissions_user_platform_problem_uidx
on public.submissions (user_id, platform, problem_key);
