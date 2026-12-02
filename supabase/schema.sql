-- ミッケリレー本番スキーマ
-- Supabase SQL Editor で一度実行する。
-- Dashboard > Authentication > Providers > Anonymous sign-ins を有効にする。
--
-- 必須テーブルに加え、漏洩と二重付与を防ぐために次を持つ。
-- * items.secret_answer は bcrypt ハッシュ。平文は保存しない。
-- * secret_location と secret_answer は SELECT 権限を外す。
--   RLS は行単位なので、列の秘匿は権限と security definer 関数で行う。
-- * item_unlocks は秘密の質問に正解したユーザー。
-- * messages.counterpart_id は投稿者と、確認済みの相手一人を結ぶ。
-- * thanks はお礼の一回限りを保証し、profiles.thanks_logs にも残す。
--
-- 善意ポイント: 投稿 +30 / 目撃 +10 / お礼を受け取る +50
-- ランク閾値（アプリ側 lib/ranks.ts と同じ）:
--   1:0 2:30 3:70 4:130 5:220 6:360 7:560 8:900 9:1400 10:2100

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- tables
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null default 'ゲスト',
  goodwill_points integer not null default 0 check (goodwill_points >= 0),
  thanks_logs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  constraint profiles_nickname_len check (char_length(nickname) between 1 and 20)
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  title text not null,
  area_name text not null,
  secret_location text not null,
  secret_question text not null,
  secret_answer text not null,
  witness_count integer not null default 1 check (witness_count >= 1),
  last_witnessed_at timestamptz not null default now(),
  image_url text,
  status text not null default '目撃中',
  creator_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint items_category_check check (
    category in (
      '鍵',
      '財布・カード',
      'スマホ・電子機器',
      'イヤホン',
      'バッグ・ポーチ',
      '傘・衣類',
      'メガネ・時計',
      'ぬいぐるみ・推し活',
      'その他'
    )
  ),
  constraint items_status_check check (status in ('目撃中', '交番届出済', '解決済')),
  constraint items_title_len check (char_length(title) between 1 and 60),
  constraint items_area_len check (char_length(area_name) between 1 and 60),
  constraint items_location_len check (char_length(secret_location) between 1 and 120),
  constraint items_question_len check (char_length(secret_question) between 1 and 80)
);

comment on column public.items.secret_location is '詳細場所。SELECT 不可。get_secret_location だけが、投稿者または確認済みユーザーに返す。';
comment on column public.items.secret_answer is '合言葉の bcrypt ハッシュ。SELECT 不可。平文は保存しない。';

create table if not exists public.item_unlocks (
  item_id uuid not null references public.items (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (item_id, user_id)
);

create table if not exists public.witnesses (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (item_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  counterpart_id uuid not null references public.profiles (id) on delete cascade,
  content text not null,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  constraint messages_content_len check (char_length(content) between 1 and 500)
);

comment on column public.messages.counterpart_id is 'この1対1の相手（確認済みユーザー）。投稿者との会話を他の確認済みユーザーから分離する。';

create table if not exists public.thanks (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete cascade,
  from_user_id uuid not null references public.profiles (id) on delete cascade,
  to_user_id uuid not null references public.profiles (id) on delete cascade,
  points integer not null default 50 check (points = 50),
  note text not null,
  created_at timestamptz not null default now(),
  unique (item_id, from_user_id)
);

create index if not exists items_feed_idx on public.items (last_witnessed_at desc);
create index if not exists items_category_idx on public.items (category);
create index if not exists items_area_idx on public.items (area_name);
create index if not exists items_creator_idx on public.items (creator_id);
create index if not exists messages_thread_idx on public.messages (item_id, counterpart_id, created_at);
create index if not exists witnesses_user_idx on public.witnesses (user_id);

-- ---------------------------------------------------------------------------
-- profile bootstrap
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, nickname)
  values (new.id, 'ゲスト')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.ensure_profile()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;
  insert into public.profiles (id, nickname)
  values (auth.uid(), 'ゲスト')
  on conflict (id) do nothing;
end;
$$;

create or replace function public.my_profile()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v jsonb;
begin
  if auth.uid() is null then
    return null;
  end if;
  select jsonb_build_object(
    'id', id,
    'nickname', nickname,
    'goodwill_points', goodwill_points,
    'thanks_logs', thanks_logs
  )
  into v
  from public.profiles
  where id = auth.uid();
  return v;
end;
$$;

create or replace function public.set_nickname(p_nickname text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v text := btrim(coalesce(p_nickname, ''));
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;
  if char_length(v) < 1 or char_length(v) > 20 then
    raise exception 'invalid nickname';
  end if;
  update public.profiles set nickname = v where id = auth.uid();
end;
$$;

-- ---------------------------------------------------------------------------
-- items, witness, secrets, thanks
-- ---------------------------------------------------------------------------

create or replace function public.grant_post_points()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
  set goodwill_points = goodwill_points + 30
  where id = new.creator_id;
  return new;
end;
$$;

drop trigger if exists items_grant_post_points on public.items;
create trigger items_grant_post_points
after insert on public.items
for each row execute function public.grant_post_points();

create or replace function public.apply_witness()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_creator uuid;
  v_status text;
begin
  select creator_id, status into v_creator, v_status
  from public.items
  where id = new.item_id;

  if v_creator is null then
    raise exception 'item not found';
  end if;
  if v_creator = new.user_id then
    raise exception 'creator cannot witness';
  end if;
  if v_status = '解決済' then
    raise exception 'item closed';
  end if;

  update public.items
  set witness_count = witness_count + 1,
      last_witnessed_at = now()
  where id = new.item_id;

  update public.profiles
  set goodwill_points = goodwill_points + 10
  where id = new.user_id;

  return new;
end;
$$;

drop trigger if exists witnesses_apply on public.witnesses;
create trigger witnesses_apply
after insert on public.witnesses
for each row execute function public.apply_witness();

create or replace function public.create_item(
  p_category text,
  p_title text,
  p_area_name text,
  p_secret_location text,
  p_secret_question text,
  p_secret_answer text,
  p_image_url text
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id uuid;
  v_title text := btrim(coalesce(p_title, ''));
  v_area text := btrim(coalesce(p_area_name, ''));
  v_location text := btrim(coalesce(p_secret_location, ''));
  v_question text := btrim(coalesce(p_secret_question, ''));
  v_answer text := btrim(coalesce(p_secret_answer, ''));
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;

  insert into public.profiles (id, nickname)
  values (auth.uid(), 'ゲスト')
  on conflict (id) do nothing;

  if p_category not in (
    '鍵',
    '財布・カード',
    'スマホ・電子機器',
    'イヤホン',
    'バッグ・ポーチ',
    '傘・衣類',
    'メガネ・時計',
    'ぬいぐるみ・推し活',
    'その他'
  ) then
    raise exception 'invalid category';
  end if;
  if char_length(v_title) < 1 or char_length(v_title) > 60 then
    raise exception 'invalid title';
  end if;
  if char_length(v_area) < 1 or char_length(v_area) > 60 then
    raise exception 'invalid area';
  end if;
  if char_length(v_location) < 1 or char_length(v_location) > 120 then
    raise exception 'invalid location';
  end if;
  if char_length(v_question) < 1 or char_length(v_question) > 80 then
    raise exception 'invalid question';
  end if;
  if char_length(v_answer) < 1 or char_length(v_answer) > 40 then
    raise exception 'invalid answer';
  end if;
  if p_image_url is null or char_length(p_image_url) < 8 or char_length(p_image_url) > 2000 then
    raise exception 'invalid image';
  end if;

  insert into public.items (
    category,
    title,
    area_name,
    secret_location,
    secret_question,
    secret_answer,
    image_url,
    status,
    witness_count,
    creator_id
  )
  values (
    p_category,
    v_title,
    v_area,
    v_location,
    v_question,
    extensions.crypt(v_answer, extensions.gen_salt('bf')),
    p_image_url,
    '目撃中',
    1,
    auth.uid()
  )
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.set_item_status(p_item_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;
  if p_status not in ('目撃中', '交番届出済', '解決済') then
    raise exception 'invalid status';
  end if;
  if not exists (
    select 1 from public.items
    where id = p_item_id and creator_id = auth.uid()
  ) then
    raise exception 'forbidden';
  end if;
  update public.items set status = p_status where id = p_item_id;
end;
$$;

create or replace function public.verify_secret_answer(p_item_id uuid, p_answer text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_creator uuid;
  v_answer text := btrim(coalesce(p_answer, ''));
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;
  if char_length(v_answer) < 1 then
    return false;
  end if;

  select secret_answer, creator_id into v_hash, v_creator
  from public.items
  where id = p_item_id;

  if v_creator is null or v_creator = auth.uid() then
    return false;
  end if;
  if v_hash is distinct from extensions.crypt(v_answer, v_hash) then
    return false;
  end if;

  insert into public.item_unlocks (item_id, user_id)
  values (p_item_id, auth.uid())
  on conflict (item_id, user_id) do nothing;

  return true;
end;
$$;

create or replace function public.get_secret_location(p_item_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_location text;
  v_creator uuid;
begin
  if auth.uid() is null then
    return null;
  end if;

  select secret_location, creator_id into v_location, v_creator
  from public.items
  where id = p_item_id;

  if v_creator is null then
    return null;
  end if;
  if v_creator = auth.uid() then
    return v_location;
  end if;
  if exists (
    select 1 from public.item_unlocks
    where item_id = p_item_id and user_id = auth.uid()
  ) then
    return v_location;
  end if;
  return null;
end;
$$;

create or replace function public.send_thanks(p_item_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_creator uuid;
  v_title text;
  v_nick text;
  v_note text := left(btrim(coalesce(p_note, '')), 200);
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;

  select creator_id, title into v_creator, v_title
  from public.items
  where id = p_item_id;

  if v_creator is null then
    raise exception 'item not found';
  end if;
  if v_creator = auth.uid() then
    raise exception 'cannot thank yourself';
  end if;
  if not exists (
    select 1 from public.item_unlocks
    where item_id = p_item_id and user_id = auth.uid()
  ) then
    raise exception 'locked';
  end if;
  if exists (
    select 1 from public.thanks
    where item_id = p_item_id and from_user_id = auth.uid()
  ) then
    raise exception 'already thanked';
  end if;

  if char_length(v_note) < 1 then
    v_note := 'ありがとうございました';
  end if;

  select nickname into v_nick from public.profiles where id = auth.uid();

  insert into public.thanks (item_id, from_user_id, to_user_id, points, note)
  values (p_item_id, auth.uid(), v_creator, 50, v_note);

  update public.profiles
  set goodwill_points = goodwill_points + 50,
      thanks_logs = coalesce(thanks_logs, '[]'::jsonb) || jsonb_build_array(
        jsonb_build_object(
          'item_id', p_item_id,
          'item_title', v_title,
          'from_user_id', auth.uid(),
          'from_nickname', coalesce(v_nick, 'ゲスト'),
          'points', 50,
          'note', v_note,
          'created_at', now()
        )
      )
  where id = v_creator;

  insert into public.messages (item_id, sender_id, counterpart_id, content, is_system)
  values (
    p_item_id,
    auth.uid(),
    auth.uid(),
    'お礼を送りました。' || v_note,
    true
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- privileges
-- ---------------------------------------------------------------------------

revoke all on table public.profiles from public, anon, authenticated;
revoke all on table public.items from public, anon, authenticated;
revoke all on table public.item_unlocks from public, anon, authenticated;
revoke all on table public.witnesses from public, anon, authenticated;
revoke all on table public.messages from public, anon, authenticated;
revoke all on table public.thanks from public, anon, authenticated;

grant select (id, nickname) on public.profiles to authenticated;
grant select (
  id,
  category,
  title,
  area_name,
  secret_question,
  witness_count,
  last_witnessed_at,
  image_url,
  status,
  creator_id,
  created_at
) on public.items to anon, authenticated;
grant select (item_id, user_id, created_at) on public.item_unlocks to authenticated;
grant select (id, item_id, user_id, created_at) on public.witnesses to authenticated;
grant insert (item_id, user_id) on public.witnesses to authenticated;
grant select (id, item_id, sender_id, counterpart_id, content, is_system, created_at) on public.messages to authenticated;
grant insert (item_id, sender_id, counterpart_id, content, is_system) on public.messages to authenticated;
grant select (item_id, from_user_id, to_user_id, note, created_at) on public.thanks to authenticated;

revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.grant_post_points() from public, anon, authenticated;
revoke all on function public.apply_witness() from public, anon, authenticated;

revoke all on function public.ensure_profile() from public, anon;
revoke all on function public.my_profile() from public, anon;
revoke all on function public.set_nickname(text) from public, anon;
revoke all on function public.create_item(text, text, text, text, text, text, text) from public, anon;
revoke all on function public.set_item_status(uuid, text) from public, anon;
revoke all on function public.verify_secret_answer(uuid, text) from public, anon;
revoke all on function public.get_secret_location(uuid) from public, anon;
revoke all on function public.send_thanks(uuid, text) from public, anon;

grant execute on function public.ensure_profile() to authenticated;
grant execute on function public.my_profile() to authenticated;
grant execute on function public.set_nickname(text) to authenticated;
grant execute on function public.create_item(text, text, text, text, text, text, text) to authenticated;
grant execute on function public.set_item_status(uuid, text) to authenticated;
grant execute on function public.verify_secret_answer(uuid, text) to authenticated;
grant execute on function public.get_secret_location(uuid) to authenticated;
grant execute on function public.send_thanks(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.item_unlocks enable row level security;
alter table public.witnesses enable row level security;
alter table public.messages enable row level security;
alter table public.thanks enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles
for select to authenticated
using (true);

drop policy if exists items_read on public.items;
create policy items_read on public.items
for select to anon, authenticated
using (true);

drop policy if exists unlocks_read on public.item_unlocks;
create policy unlocks_read on public.item_unlocks
for select to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.items i
    where i.id = item_id and i.creator_id = auth.uid()
  )
);

drop policy if exists witnesses_read on public.witnesses;
create policy witnesses_read on public.witnesses
for select to authenticated
using (user_id = auth.uid());

drop policy if exists witnesses_insert on public.witnesses;
create policy witnesses_insert on public.witnesses
for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists messages_read on public.messages;
create policy messages_read on public.messages
for select to authenticated
using (
  sender_id = auth.uid()
  or counterpart_id = auth.uid()
  or exists (
    select 1 from public.items i
    where i.id = item_id and i.creator_id = auth.uid()
  )
);

drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages
for insert to authenticated
with check (
  sender_id = auth.uid()
  and is_system = false
  and exists (
    select 1 from public.items i
    where i.id = item_id
      and (
        (
          i.creator_id = auth.uid()
          and exists (
            select 1 from public.item_unlocks u
            where u.item_id = i.id and u.user_id = counterpart_id
          )
        )
        or (
          i.creator_id <> auth.uid()
          and counterpart_id = auth.uid()
          and exists (
            select 1 from public.item_unlocks u
            where u.item_id = i.id and u.user_id = auth.uid()
          )
        )
      )
  )
);

drop policy if exists thanks_read on public.thanks;
create policy thanks_read on public.thanks
for select to authenticated
using (from_user_id = auth.uid() or to_user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- storage: jpeg only, path starts with the user id
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-images', 'item-images', true, 5242880, array['image/jpeg'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists item_images_read on storage.objects;
create policy item_images_read on storage.objects
for select to public
using (bucket_id = 'item-images');

drop policy if exists item_images_insert on storage.objects;
create policy item_images_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'item-images'
  and split_part(name, '/', 1) = auth.uid()::text
);
