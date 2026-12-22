-- M5: Contact messages, guestbook comments, atomic likes RPC & avatar storage RLS

create extension if not exists pgcrypto;

-- 1. Tables
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  constraint contact_messages_name_len check (char_length(btrim(name)) between 1 and 120),
  constraint contact_messages_email_fmt check (
    char_length(btrim(email)) between 3 and 254
    and btrim(email) ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ),
  constraint contact_messages_message_len check (char_length(btrim(message)) between 1 and 2000)
);

create table public.guestbook_comments (
  id uuid primary key default gen_random_uuid(),
  author text not null,
  message text not null,
  avatar_url text,
  is_admin boolean not null default false,
  is_pinned boolean not null default false,
  is_hidden boolean not null default false,
  likes_count integer not null default 0,
  created_at timestamptz not null default now(),
  constraint guestbook_comments_author_len check (char_length(btrim(author)) between 1 and 80),
  constraint guestbook_comments_message_len check (char_length(btrim(message)) between 1 and 1000),
  constraint guestbook_comments_avatar_url_fmt check (
    avatar_url is null or avatar_url ~* '^https?://'
  ),
  constraint guestbook_comments_likes_non_negative check (likes_count >= 0)
);

create table public.guestbook_comment_likes (
  comment_id uuid not null references public.guestbook_comments(id) on delete cascade,
  visitor_token uuid not null,
  created_at timestamptz not null default now(),
  primary key (comment_id, visitor_token)
);

-- 2. Indexes
create index contact_messages_created_at_idx
  on public.contact_messages (created_at desc);

create index guestbook_comments_visible_order_idx
  on public.guestbook_comments (is_pinned desc, created_at desc)
  where is_hidden = false;

create index guestbook_comment_likes_visitor_idx
  on public.guestbook_comment_likes (visitor_token);

-- 3. RLS & Explicit Least-Privilege Grants
alter table public.contact_messages enable row level security;
alter table public.guestbook_comments enable row level security;
alter table public.guestbook_comment_likes enable row level security;

revoke all on public.contact_messages from anon, authenticated;
grant insert (name, email, message) on public.contact_messages to anon;
grant select, insert, update, delete on public.contact_messages to authenticated;

revoke all on public.guestbook_comments from anon, authenticated;
grant select on public.guestbook_comments to anon, authenticated;
grant insert (author, message, avatar_url) on public.guestbook_comments to anon;
grant insert, update, delete on public.guestbook_comments to authenticated;

revoke all on public.guestbook_comment_likes from anon, authenticated;
grant select, delete on public.guestbook_comment_likes to authenticated;

-- contact_messages policies
create policy anon_insert_contact_messages
  on public.contact_messages
  for insert
  to anon
  with check (is_read = false and char_length(btrim(name)) > 0);

create policy admin_select_contact_messages
  on public.contact_messages
  for select
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

create policy admin_insert_contact_messages
  on public.contact_messages
  for insert
  to authenticated
  with check ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

create policy admin_update_contact_messages
  on public.contact_messages
  for update
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'))
  with check ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

create policy admin_delete_contact_messages
  on public.contact_messages
  for delete
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

-- guestbook_comments policies
create policy anon_select_visible_guestbook_comments
  on public.guestbook_comments
  for select
  to anon
  using (is_hidden = false);

create policy authenticated_select_guestbook_comments
  on public.guestbook_comments
  for select
  to authenticated
  using (
    is_hidden = false
    or (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  );

create policy anon_insert_guestbook_comments
  on public.guestbook_comments
  for insert
  to anon
  with check (
    is_admin = false
    and is_pinned = false
    and is_hidden = false
    and likes_count = 0
  );

create policy authenticated_insert_guestbook_comments
  on public.guestbook_comments
  for insert
  to authenticated
  with check (
    (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
    or (
      is_admin = false
      and is_pinned = false
      and is_hidden = false
      and likes_count = 0
    )
  );

create policy admin_update_guestbook_comments
  on public.guestbook_comments
  for update
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'))
  with check ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

create policy admin_delete_guestbook_comments
  on public.guestbook_comments
  for delete
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

-- guestbook_comment_likes policies
create policy admin_select_guestbook_comment_likes
  on public.guestbook_comment_likes
  for select
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

create policy admin_delete_guestbook_comment_likes
  on public.guestbook_comment_likes
  for delete
  to authenticated
  using ((((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));

-- 4. Atomic Like Toggle & Liked IDs RPCs
create or replace function public.toggle_comment_like(
  p_comment_id uuid,
  p_visitor_token uuid
)
returns table (likes_count integer, liked_by_me boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer := 0;
  v_inserted integer := 0;
  v_likes integer := 0;
  v_liked boolean := false;
begin
  if p_comment_id is null or p_visitor_token is null then
    raise exception 'comment_id and visitor_token are required' using errcode = '22023';
  end if;

  -- Lock visible comment row so concurrent toggles serialize cleanly
  perform 1
  from public.guestbook_comments c
  where c.id = p_comment_id
    and c.is_hidden = false
  for update;

  if not found then
    raise exception 'Comment not found or hidden' using errcode = 'P0002';
  end if;

  delete from public.guestbook_comment_likes l
  where l.comment_id = p_comment_id
    and l.visitor_token = p_visitor_token;
  get diagnostics v_deleted = row_count;

  if v_deleted > 0 then
    update public.guestbook_comments c
    set likes_count = greatest(0, c.likes_count - 1)
    where c.id = p_comment_id
    returning c.likes_count into v_likes;
    v_liked := false;
  else
    insert into public.guestbook_comment_likes (comment_id, visitor_token)
    values (p_comment_id, p_visitor_token)
    on conflict (comment_id, visitor_token) do nothing;
    get diagnostics v_inserted = row_count;

    if v_inserted > 0 then
      update public.guestbook_comments c
      set likes_count = c.likes_count + 1
      where c.id = p_comment_id
      returning c.likes_count into v_likes;
      v_liked := true;
    else
      select c.likes_count into v_likes
      from public.guestbook_comments c
      where c.id = p_comment_id;
      v_liked := true;
    end if;
  end if;

  return query select v_likes, v_liked;
end;
$$;

create or replace function public.get_visitor_liked_comment_ids(
  p_visitor_token uuid
)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select l.comment_id
  from public.guestbook_comment_likes l
  inner join public.guestbook_comments c on c.id = l.comment_id
  where l.visitor_token = p_visitor_token
    and c.is_hidden = false;
$$;

revoke all on function public.toggle_comment_like(uuid, uuid) from public;
grant execute on function public.toggle_comment_like(uuid, uuid) to anon, authenticated;

revoke all on function public.get_visitor_liked_comment_ids(uuid) from public;
grant execute on function public.get_visitor_liked_comment_ids(uuid) to anon, authenticated;

-- 5. Public Avatar Storage Bucket & Policies
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'guestbook-avatars',
  'guestbook-avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy anon_upload_guestbook_avatars
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'guestbook-avatars'
    and name ~* '^avatars/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
  );

create policy admin_select_guestbook_avatars
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'guestbook-avatars'
    and (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  );

create policy admin_delete_guestbook_avatars
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'guestbook-avatars'
    and (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
  );
