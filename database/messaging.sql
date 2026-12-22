-- Department of Zoology portal: staff chat, contact the administration, and announcements.
-- Run ONCE, after schema.sql. Supabase > SQL Editor > New query > paste > Run.
--
-- Chat is for teaching staff (lecturers and the admin) only.
-- Nobody, the admin included, can read a conversation they are not part of.
-- Everything is written through the functions below, never straight into the tables.

-------------------------------------------------------------------------------
-- Tables
-------------------------------------------------------------------------------
create table public.announcements (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (length(trim(title)) between 1 and 140),
  body       text not null default '' check (length(body) <= 2000),
  audience   text not null default 'all' check (audience in ('all','staff','students')),
  pinned     boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.conversations (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null check (kind in ('group','direct')),
  title           text check (title is null or length(trim(title)) between 1 and 80),
  direct_key      text unique,                       -- "id:id" (sorted) so two people share one chat
  created_by      uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  check ((kind = 'group' and title is not null and direct_key is null)
      or (kind = 'direct' and direct_key is not null))
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id         uuid not null references public.profiles(id) on delete cascade,
  is_owner        boolean not null default false,
  joined_at       timestamptz not null default now(),   -- a new member sees messages from this moment
  last_read_at    timestamptz not null default now(),
  left_at         timestamptz,
  primary key (conversation_id, user_id)
);

create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id       uuid not null references public.profiles(id) on delete cascade,
  body            text not null default '',
  created_at      timestamptz not null default now(),
  deleted_at      timestamptz,
  check ((deleted_at is not null and body = '') or length(trim(body)) between 1 and 4000)
);
create index messages_thread on public.messages (conversation_id, created_at desc);
create index members_user on public.conversation_members (user_id) where left_at is null;

create table public.support_requests (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  category     text not null default 'question' check (category in ('question','problem','account','content','other')),
  subject      text not null check (length(trim(subject)) between 3 and 140),
  status       text not null default 'open' check (status in ('open','answered','closed')),
  user_unread  boolean not null default false,
  admin_unread boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.support_messages (
  id         uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.support_requests(id) on delete cascade,
  sender_id  uuid not null references public.profiles(id) on delete cascade,
  from_admin boolean not null,
  body       text not null check (length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index support_messages_thread on public.support_messages (request_id, created_at);
create index support_requests_user on public.support_requests (user_id, updated_at desc);

-------------------------------------------------------------------------------
-- Helpers
-------------------------------------------------------------------------------
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles
                 where id = auth.uid() and status = 'approved' and role in ('instructor','admin'))
$$;

create or replace function public.is_member(p_conv uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff() and exists (
    select 1 from conversation_members
    where conversation_id = p_conv and user_id = auth.uid() and left_at is null)
$$;

-- a member reads only what was said after they joined
create or replace function public.can_read_message(p_conv uuid, p_at timestamptz) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_staff() and exists (
    select 1 from conversation_members
    where conversation_id = p_conv and user_id = auth.uid() and left_at is null and p_at >= joined_at)
$$;

create or replace function public.can_read_announcement(p_audience text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles p where p.id = auth.uid() and p.status = 'approved' and (
    p.role = 'admin' or p_audience = 'all'
    or (p_audience = 'staff' and p.role = 'instructor')
    or (p_audience = 'students' and p.role = 'student')))
$$;

-------------------------------------------------------------------------------
-- Row level security (reading only: every change goes through a function)
-------------------------------------------------------------------------------
alter table public.announcements        enable row level security;
alter table public.conversations        enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages             enable row level security;
alter table public.support_requests     enable row level security;
alter table public.support_messages     enable row level security;

create policy announcements_read on public.announcements for select to authenticated
  using (public.can_read_announcement(audience));
create policy announcements_admin on public.announcements for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy conversations_read on public.conversations for select to authenticated
  using (public.is_member(id));
create policy members_read on public.conversation_members for select to authenticated
  using (public.is_member(conversation_id));
create policy messages_read on public.messages for select to authenticated
  using (public.can_read_message(conversation_id, created_at));

create policy support_requests_read on public.support_requests for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy support_messages_read on public.support_messages for select to authenticated
  using (exists (select 1 from support_requests r
                 where r.id = request_id and (r.user_id = auth.uid() or public.is_admin())));

-------------------------------------------------------------------------------
-- Staff chat
-------------------------------------------------------------------------------
create or replace function public.staff_directory()
returns table (id uuid, full_name text, role text, photo_path text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.role, p.photo_path
  from profiles p
  where public.is_staff() and p.status = 'approved' and p.role in ('instructor','admin')
  order by p.full_name
$$;

create or replace function public.chat_start_direct(p_other uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_me uuid := auth.uid(); v_key text; v_id uuid;
begin
  if not public.is_staff() then raise exception 'Chat is for teaching staff'; end if;
  if p_other is null or p_other = v_me then raise exception 'Choose someone else to write to'; end if;
  if not exists (select 1 from profiles where id = p_other and status = 'approved' and role in ('instructor','admin')) then
    raise exception 'You can only write to teaching staff';
  end if;
  v_key := least(v_me::text, p_other::text) || ':' || greatest(v_me::text, p_other::text);
  select id into v_id from conversations where direct_key = v_key;
  if v_id is null then
    insert into conversations (kind, direct_key, created_by) values ('direct', v_key, v_me)
    on conflict (direct_key) do nothing returning id into v_id;
    if v_id is null then select id into v_id from conversations where direct_key = v_key; end if;
    insert into conversation_members (conversation_id, user_id) values (v_id, v_me), (v_id, p_other)
    on conflict do nothing;
  end if;
  return v_id;
end $$;

create or replace function public.chat_create_group(p_title text, p_members uuid[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_me uuid := auth.uid(); v_id uuid; v_title text := trim(coalesce(p_title, ''));
begin
  if not public.is_staff() then raise exception 'Chat is for teaching staff'; end if;
  if length(v_title) not between 1 and 80 then raise exception 'Give the group a name of up to 80 characters'; end if;
  if p_members is null or coalesce(array_length(p_members, 1), 0) not between 1 and 150 then
    raise exception 'Choose between 1 and 150 members';
  end if;
  if exists (select 1 from unnest(p_members) m
             where not exists (select 1 from profiles p where p.id = m and p.status = 'approved' and p.role in ('instructor','admin'))) then
    raise exception 'Groups can only include teaching staff';
  end if;
  insert into conversations (kind, title, created_by) values ('group', v_title, v_me) returning id into v_id;
  insert into conversation_members (conversation_id, user_id, is_owner) values (v_id, v_me, true);
  insert into conversation_members (conversation_id, user_id)
    select distinct v_id, m from unnest(p_members) m where m <> v_me
  on conflict do nothing;
  return v_id;
end $$;

create or replace function public.chat_add_members(p_conv uuid, p_members uuid[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from conversation_members m join conversations c on c.id = m.conversation_id
                 where m.conversation_id = p_conv and m.user_id = auth.uid() and m.is_owner
                   and m.left_at is null and c.kind = 'group') or not public.is_staff() then
    raise exception 'Only the person who made the group can add members';
  end if;
  if p_members is null or coalesce(array_length(p_members, 1), 0) not between 1 and 150 then
    raise exception 'Choose between 1 and 150 members';
  end if;
  if exists (select 1 from unnest(p_members) m
             where not exists (select 1 from profiles p where p.id = m and p.status = 'approved' and p.role in ('instructor','admin'))) then
    raise exception 'Groups can only include teaching staff';
  end if;
  insert into conversation_members (conversation_id, user_id)
    select p_conv, m from unnest(p_members) m
  on conflict (conversation_id, user_id)
    do update set left_at = null, joined_at = now(), last_read_at = now()
    where conversation_members.left_at is not null;
end $$;

create or replace function public.chat_leave(p_conv uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from conversations where id = p_conv and kind = 'group') then
    raise exception 'Only groups can be left';
  end if;
  update conversation_members set left_at = now()
  where conversation_id = p_conv and user_id = auth.uid() and left_at is null;
end $$;

create or replace function public.chat_send(p_conv uuid, p_body text) returns public.messages
language plpgsql security definer set search_path = public as $$
declare m messages; v_body text := trim(coalesce(p_body, ''));
begin
  if not public.is_member(p_conv) then raise exception 'You are not part of this conversation'; end if;
  if length(v_body) not between 1 and 4000 then raise exception 'A message needs 1 to 4000 characters'; end if;
  if (select count(*) from messages where sender_id = auth.uid() and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'You are sending too fast. Wait a moment.';
  end if;
  insert into messages (conversation_id, sender_id, body) values (p_conv, auth.uid(), v_body) returning * into m;
  update conversations set last_message_at = m.created_at where id = p_conv;
  update conversation_members set last_read_at = m.created_at where conversation_id = p_conv and user_id = auth.uid();
  return m;
end $$;

create or replace function public.chat_remove_message(p_msg uuid) returns void
language sql security definer set search_path = public as $$
  update messages set body = '', deleted_at = now()
  where id = p_msg and sender_id = auth.uid() and deleted_at is null and public.is_member(conversation_id)
$$;

create or replace function public.chat_mark_read(p_conv uuid) returns void
language sql security definer set search_path = public as $$
  update conversation_members set last_read_at = now()
  where conversation_id = p_conv and user_id = auth.uid() and left_at is null and public.is_staff()
$$;

create or replace function public.chat_inbox()
returns table (conversation_id uuid, kind text, title text, other_user uuid, member_count bigint, is_owner boolean,
               last_at timestamptz, last_body text, last_sender uuid, last_deleted boolean, unread bigint)
language sql stable security definer set search_path = public as $$
  select c.id, c.kind, c.title,
         case when c.kind = 'direct' then
           (select o.user_id from conversation_members o where o.conversation_id = c.id and o.user_id <> auth.uid() limit 1) end,
         (select count(*) from conversation_members o where o.conversation_id = c.id and o.left_at is null),
         me.is_owner,
         coalesce(lm.created_at, c.created_at), lm.body, lm.sender_id, coalesce(lm.deleted_at is not null, false),
         (select count(*) from messages u
          where u.conversation_id = c.id and u.created_at > me.last_read_at and u.created_at >= me.joined_at
            and u.sender_id <> auth.uid() and u.deleted_at is null)
  from conversations c
  join conversation_members me on me.conversation_id = c.id and me.user_id = auth.uid() and me.left_at is null
  left join lateral (select m.created_at, m.body, m.sender_id, m.deleted_at from messages m
                     where m.conversation_id = c.id and m.created_at >= me.joined_at
                     order by m.created_at desc limit 1) lm on true
  where public.is_staff()
  order by coalesce(lm.created_at, c.created_at) desc
$$;

create or replace function public.chat_members(p_conv uuid)
returns table (user_id uuid, full_name text, role text, photo_path text, is_owner boolean)
language sql stable security definer set search_path = public as $$
  select m.user_id, p.full_name, p.role, p.photo_path, m.is_owner
  from conversation_members m join profiles p on p.id = m.user_id
  where public.is_member(p_conv) and m.conversation_id = p_conv and m.left_at is null
  order by m.is_owner desc, p.full_name
$$;

-------------------------------------------------------------------------------
-- Contact the administration
-------------------------------------------------------------------------------
create or replace function public.support_create(p_category text, p_subject text, p_body text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_body text := trim(coalesce(p_body, ''));
begin
  if not public.is_approved() then raise exception 'Please sign in'; end if;
  if length(trim(coalesce(p_subject, ''))) not between 3 and 140 then raise exception 'The subject needs 3 to 140 characters'; end if;
  if length(v_body) not between 1 and 4000 then raise exception 'The message needs 1 to 4000 characters'; end if;
  if (select count(*) from support_requests where user_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'You have sent many requests today. Please wait for an answer, or try again tomorrow.';
  end if;
  insert into support_requests (user_id, category, subject)
  values (auth.uid(), coalesce(nullif(p_category, ''), 'question'), trim(p_subject)) returning id into v_id;
  insert into support_messages (request_id, sender_id, from_admin, body) values (v_id, auth.uid(), false, v_body);
  return v_id;
end $$;

create or replace function public.support_reply(p_request uuid, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare r support_requests; v_admin boolean := public.is_admin(); v_body text := trim(coalesce(p_body, ''));
begin
  select * into r from support_requests where id = p_request and (user_id = auth.uid() or v_admin) for update;
  if r.id is null or not public.is_approved() then raise exception 'Request not found'; end if;
  if length(v_body) not between 1 and 4000 then raise exception 'The message needs 1 to 4000 characters'; end if;
  if r.status = 'closed' and not v_admin then raise exception 'This request is closed. Send a new one.'; end if;
  if not v_admin and (select count(*) from support_messages
                      where request_id = p_request and sender_id = auth.uid() and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'You are sending too fast. Wait a moment.';
  end if;
  insert into support_messages (request_id, sender_id, from_admin, body) values (p_request, auth.uid(), v_admin, v_body);
  if v_admin then
    update support_requests set status = 'answered', user_unread = true, admin_unread = false, updated_at = now() where id = p_request;
  else
    update support_requests set status = 'open', admin_unread = true, updated_at = now() where id = p_request;
  end if;
end $$;

create or replace function public.support_set_status(p_request uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can change a request'; end if;
  if p_status not in ('open','answered','closed') then raise exception 'Unknown status'; end if;
  update support_requests set status = p_status, updated_at = now() where id = p_request;
end $$;

create or replace function public.support_mark_read(p_request uuid) returns void
language sql security definer set search_path = public as $$
  update support_requests set
    user_unread  = case when user_id = auth.uid() then false else user_unread end,
    admin_unread = case when public.is_admin() then false else admin_unread end
  where id = p_request and (user_id = auth.uid() or public.is_admin()) and public.is_approved()
$$;

-------------------------------------------------------------------------------
-- Permissions
-------------------------------------------------------------------------------
revoke all on public.announcements, public.conversations, public.conversation_members, public.messages,
              public.support_requests, public.support_messages from anon, authenticated;
grant select, insert, update, delete on public.announcements to authenticated;
grant select on public.conversations, public.conversation_members, public.messages,
                public.support_requests, public.support_messages to authenticated;

revoke execute on function
  public.is_staff(), public.is_member(uuid), public.can_read_message(uuid, timestamptz), public.can_read_announcement(text),
  public.staff_directory(), public.chat_start_direct(uuid), public.chat_create_group(text, uuid[]),
  public.chat_add_members(uuid, uuid[]), public.chat_leave(uuid), public.chat_send(uuid, text),
  public.chat_remove_message(uuid), public.chat_mark_read(uuid), public.chat_inbox(), public.chat_members(uuid),
  public.support_create(text, text, text), public.support_reply(uuid, text), public.support_set_status(uuid, text),
  public.support_mark_read(uuid)
from public, anon, authenticated;

grant execute on function
  public.is_staff(), public.is_member(uuid), public.can_read_message(uuid, timestamptz), public.can_read_announcement(text),
  public.staff_directory(), public.chat_start_direct(uuid), public.chat_create_group(text, uuid[]),
  public.chat_add_members(uuid, uuid[]), public.chat_leave(uuid), public.chat_send(uuid, text),
  public.chat_remove_message(uuid), public.chat_mark_read(uuid), public.chat_inbox(), public.chat_members(uuid),
  public.support_create(text, text, text), public.support_reply(uuid, text), public.support_set_status(uuid, text),
  public.support_mark_read(uuid)
to authenticated;

-- new chat messages reach open pages straight away (Supabase Realtime); pages also refresh every few seconds
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
