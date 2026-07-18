-- CodePulse cloud account data model for Supabase project vbugolhtfrlnrobahhzi.
-- Client applications use the anon key; every user-owned table is protected by RLS.

create extension if not exists citext with schema extensions;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username extensions.citext not null unique,
  display_name text,
  avatar_url text,
  bio text not null default '',
  theme text not null default 'light' check (theme in ('light', 'dark', 'system')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint profiles_username_format check (
    username::text ~ '^[A-Za-z0-9_]{3,24}$'
  ),
  constraint profiles_display_name_length check (
    display_name is null or char_length(display_name) between 1 and 40
  ),
  constraint profiles_bio_length check (char_length(bio) <= 500)
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  generated_username text;
begin
  -- UUID-derived fallback cannot collide and never trusts unvalidated signup metadata.
  generated_username := 'user_' || replace(new.id::text, '-', '');
  generated_username := left(generated_username, 24);

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    generated_username,
    nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 40), '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create table public.custom_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  template_key text not null,
  name text not null,
  description text not null default '',
  language text not null default 'cpp',
  code text not null default '',
  category text not null default 'custom',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, template_key),
  constraint custom_templates_key_length check (char_length(template_key) between 1 and 100),
  constraint custom_templates_name_length check (char_length(name) between 1 and 100)
);

create table public.template_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  template_key text not null,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, template_key),
  constraint template_favorites_key_length check (char_length(template_key) between 1 and 100)
);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  problem_key text not null,
  platform text not null default 'custom',
  problem_name text,
  verdict text,
  rating integer check (rating is null or rating between 0 and 5000),
  tags text[] not null default '{}',
  language text,
  source_code text,
  submitted_at timestamptz not null default timezone('utc', now()),
  created_at timestamptz not null default timezone('utc', now()),
  constraint submissions_problem_key_length check (char_length(problem_key) between 1 and 160)
);

create index submissions_user_time_idx on public.submissions (user_id, submitted_at desc);
create index submissions_user_problem_idx on public.submissions (user_id, problem_key);

create table public.weekly_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, week_start)
);

create table public.ai_workspaces (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('translation', 'solution')),
  source text not null default '',
  result text not null default '',
  language text not null default 'zh-CN',
  history jsonb not null default '[]'::jsonb check (jsonb_typeof(history) = 'array'),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, kind)
);

create table public.follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  followed_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (follower_id, followed_id),
  constraint follows_not_self check (follower_id <> followed_id)
);

create index follows_followed_idx on public.follows (followed_id, created_at desc);

create table public.friendships (
  user_low uuid not null references auth.users(id) on delete cascade,
  user_high uuid not null references auth.users(id) on delete cascade,
  requested_by uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_low, user_high),
  constraint friendships_canonical_pair check (user_low::text < user_high::text),
  constraint friendships_requester_is_member check (requested_by in (user_low, user_high))
);

create or replace function public.protect_friendship_identity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_low <> old.user_low
     or new.user_high <> old.user_high
     or new.requested_by <> old.requested_by then
    raise exception 'Friendship participants cannot be changed';
  end if;
  if old.status <> 'pending' or new.status not in ('accepted', 'declined') then
    raise exception 'Invalid friendship state transition';
  end if;
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create trigger protect_friendship_identity_before_update
before update on public.friendships
for each row execute function public.protect_friendship_identity();

create or replace function public.are_friends(first_user uuid, second_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.friendships f
    where f.status = 'accepted'
      and f.user_low = least(first_user, second_user)
      and f.user_high = greatest(first_user, second_user)
  );
$$;

revoke all on function public.are_friends(uuid, uuid) from public;
grant execute on function public.are_friends(uuid, uuid) to authenticated;

create table public.journals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  content text not null,
  tags text[] not null default '{}',
  visibility text not null default 'public' check (visibility in ('public', 'friends', 'private')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint journals_title_length check (char_length(title) between 1 and 160),
  constraint journals_content_length check (char_length(content) between 1 and 100000)
);

create index journals_public_time_idx on public.journals (created_at desc) where visibility = 'public';
create index journals_user_time_idx on public.journals (user_id, created_at desc);

create table public.journal_likes (
  journal_id uuid not null references public.journals(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (journal_id, user_id)
);

create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger custom_templates_set_updated_at before update on public.custom_templates
for each row execute function public.set_updated_at();
create trigger weekly_summaries_set_updated_at before update on public.weekly_summaries
for each row execute function public.set_updated_at();
create trigger ai_workspaces_set_updated_at before update on public.ai_workspaces
for each row execute function public.set_updated_at();
create trigger journals_set_updated_at before update on public.journals
for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.custom_templates enable row level security;
alter table public.template_favorites enable row level security;
alter table public.submissions enable row level security;
alter table public.weekly_summaries enable row level security;
alter table public.ai_workspaces enable row level security;
alter table public.follows enable row level security;
alter table public.friendships enable row level security;
alter table public.journals enable row level security;
alter table public.journal_likes enable row level security;

-- Profiles contain only intentionally public account fields. Authentication is required.
create policy profiles_read_authenticated on public.profiles
for select to authenticated using (true);
create policy profiles_insert_self on public.profiles
for insert to authenticated with check (id = auth.uid());
create policy profiles_update_self on public.profiles
for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy custom_templates_owner_all on public.custom_templates
for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy template_favorites_owner_all on public.template_favorites
for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy submissions_owner_all on public.submissions
for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy weekly_summaries_owner_all on public.weekly_summaries
for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy ai_workspaces_owner_all on public.ai_workspaces
for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy follows_participants_read on public.follows
for select to authenticated using (auth.uid() in (follower_id, followed_id));
create policy follows_create_self on public.follows
for insert to authenticated with check (follower_id = auth.uid());
create policy follows_delete_self on public.follows
for delete to authenticated using (follower_id = auth.uid());

create policy friendships_participants_read on public.friendships
for select to authenticated using (auth.uid() in (user_low, user_high));
create policy friendships_request_create on public.friendships
for insert to authenticated with check (
  requested_by = auth.uid()
  and auth.uid() in (user_low, user_high)
  and status = 'pending'
);
create policy friendships_recipient_respond on public.friendships
for update to authenticated
using (auth.uid() in (user_low, user_high) and requested_by <> auth.uid() and status = 'pending')
with check (auth.uid() in (user_low, user_high) and requested_by <> auth.uid());
create policy friendships_participant_delete on public.friendships
for delete to authenticated using (auth.uid() in (user_low, user_high));

create policy journals_visible_read on public.journals
for select to authenticated using (
  user_id = auth.uid()
  or visibility = 'public'
  or (visibility = 'friends' and public.are_friends(user_id, auth.uid()))
);
create policy journals_create_self on public.journals
for insert to authenticated with check (user_id = auth.uid());
create policy journals_update_self on public.journals
for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy journals_delete_self on public.journals
for delete to authenticated using (user_id = auth.uid());

create policy journal_likes_visible_read on public.journal_likes
for select to authenticated using (
  exists (select 1 from public.journals j where j.id = journal_id)
);
create policy journal_likes_create_self on public.journal_likes
for insert to authenticated with check (
  user_id = auth.uid()
  and exists (select 1 from public.journals j where j.id = journal_id)
);
create policy journal_likes_delete_self on public.journal_likes
for delete to authenticated using (user_id = auth.uid());

-- Public avatar reads make profile image URLs usable on a static GitHub Pages site.
-- Object mutation is still restricted to the directory named with the owner's UUID.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy avatars_insert_own_folder on storage.objects
for insert to authenticated with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);
create policy avatars_update_own_folder on storage.objects
for update to authenticated
using (bucket_id = 'avatars' and owner_id = auth.uid()::text)
with check (
  bucket_id = 'avatars'
  and owner_id = auth.uid()::text
  and (storage.foldername(name))[1] = auth.uid()::text
);
create policy avatars_delete_own_folder on storage.objects
for delete to authenticated using (
  bucket_id = 'avatars' and owner_id = auth.uid()::text
);

-- Existing Auth users pre-dating this migration receive deterministic profiles.
insert into public.profiles (id, username, display_name)
select
  u.id,
  left('user_' || replace(u.id::text, '-', ''), 24),
  nullif(left(trim(coalesce(u.raw_user_meta_data ->> 'display_name', '')), 40), '')
from auth.users u
on conflict (id) do nothing;

