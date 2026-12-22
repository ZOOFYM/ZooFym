-- Department of Zoology portal: files and pictures in staff chat.
-- Run ONCE, after messaging.sql. Supabase > SQL Editor > New query > paste > Run.
--
-- A message can now carry up to 10 files of any type (25 MB each).
-- Files sit in a private storage bucket. Only people who can read the message can open its files.

-------------------------------------------------------------------------------
-- A message may be only files, so the text is allowed to be empty
-------------------------------------------------------------------------------
do $$
declare c record;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.messages'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%deleted_at%'
  loop
    execute format('alter table public.messages drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.messages add constraint messages_body_ok
  check ((deleted_at is not null and body = '') or (deleted_at is null and length(body) <= 4000));

-------------------------------------------------------------------------------
-- Files of a message
-------------------------------------------------------------------------------
create table public.message_files (
  id              uuid primary key default gen_random_uuid(),
  message_id      uuid not null references public.messages(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  created_at      timestamptz not null,                        -- same moment as the message
  position        smallint not null default 0,                 -- order inside the message
  path            text not null unique,                        -- <conversation id>/<sender id>/<random>-<file name>
  file_name       text not null check (length(file_name) between 1 and 200),
  size            bigint not null check (size between 0 and 26214400),
  mime            text not null default 'application/octet-stream' check (length(mime) between 1 and 120)
);
create index message_files_message on public.message_files (message_id);

alter table public.message_files enable row level security;
create policy message_files_read on public.message_files for select to authenticated
  using (public.can_read_message(conversation_id, created_at));

revoke all on public.message_files from anon, authenticated;
grant select on public.message_files to authenticated;

-------------------------------------------------------------------------------
-- Sending and removing
-------------------------------------------------------------------------------
create or replace function public.try_uuid(p_text text) returns uuid
language plpgsql immutable set search_path = public as $$
begin
  return p_text::uuid;
exception when others then
  return null;
end $$;

create or replace function public.chat_send_files(p_conv uuid, p_body text, p_files jsonb) returns public.messages
language plpgsql security definer set search_path = public as $$
declare
  m messages; f jsonb; v_path text; i int;
  v_body text := trim(coalesce(p_body, ''));
  v_files jsonb := coalesce(p_files, '[]'::jsonb);
begin
  if not public.is_member(p_conv) then raise exception 'You are not part of this conversation'; end if;
  if jsonb_typeof(v_files) <> 'array' then raise exception 'The files are not in the right form'; end if;
  if jsonb_array_length(v_files) > 10 then raise exception 'You can send up to 10 files in one message'; end if;
  if length(v_body) > 4000 then raise exception 'A message needs at most 4000 characters'; end if;
  if v_body = '' and jsonb_array_length(v_files) = 0 then raise exception 'Write a message or attach a file'; end if;
  if (select count(*) from messages where sender_id = auth.uid() and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'You are sending too fast. Wait a moment.';
  end if;

  insert into messages (conversation_id, sender_id, body) values (p_conv, auth.uid(), v_body) returning * into m;

  for i in 0 .. jsonb_array_length(v_files) - 1 loop
    f := v_files -> i;
    v_path := f ->> 'path';
    if v_path is null
       or split_part(v_path, '/', 1) <> p_conv::text
       or split_part(v_path, '/', 2) <> auth.uid()::text
       or split_part(v_path, '/', 3) = '' then
      raise exception 'A file does not belong to this conversation';
    end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'chat-files' and o.name = v_path) then
      raise exception 'A file was not uploaded. Please try again.';
    end if;
    insert into message_files (message_id, conversation_id, created_at, position, path, file_name, size, mime)
    values (m.id, p_conv, m.created_at, i, v_path,
            left(coalesce(nullif(trim(f ->> 'name'), ''), 'file'), 200),
            least(greatest(coalesce((f ->> 'size')::bigint, 0), 0), 26214400),
            left(coalesce(nullif(trim(f ->> 'mime'), ''), 'application/octet-stream'), 120));
  end loop;

  update conversations set last_message_at = m.created_at where id = p_conv;
  update conversation_members set last_read_at = m.created_at where conversation_id = p_conv and user_id = auth.uid();
  return m;
end $$;

-- removing a message also closes its files
create or replace function public.chat_remove_message(p_msg uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update messages set body = '', deleted_at = now()
  where id = p_msg and sender_id = auth.uid() and deleted_at is null and public.is_member(conversation_id);
  if found then delete from message_files where message_id = p_msg; end if;
end $$;

-- the conversation list shows "Photo" or "File" for a message that is only files
drop function if exists public.chat_inbox();
create function public.chat_inbox()
returns table (conversation_id uuid, kind text, title text, other_user uuid, member_count bigint, is_owner boolean,
               last_at timestamptz, last_body text, last_sender uuid, last_deleted boolean, unread bigint,
               last_files bigint, last_images bigint)
language sql stable security definer set search_path = public as $$
  select c.id, c.kind, c.title,
         case when c.kind = 'direct' then
           (select o.user_id from conversation_members o where o.conversation_id = c.id and o.user_id <> auth.uid() limit 1) end,
         (select count(*) from conversation_members o where o.conversation_id = c.id and o.left_at is null),
         me.is_owner,
         coalesce(lm.created_at, c.created_at), lm.body, lm.sender_id, coalesce(lm.deleted_at is not null, false),
         (select count(*) from messages u
          where u.conversation_id = c.id and u.created_at > me.last_read_at and u.created_at >= me.joined_at
            and u.sender_id <> auth.uid() and u.deleted_at is null),
         coalesce((select count(*) from message_files f where f.message_id = lm.id), 0),
         coalesce((select count(*) from message_files f where f.message_id = lm.id and f.mime like 'image/%'), 0)
  from conversations c
  join conversation_members me on me.conversation_id = c.id and me.user_id = auth.uid() and me.left_at is null
  left join lateral (select m.id, m.created_at, m.body, m.sender_id, m.deleted_at from messages m
                     where m.conversation_id = c.id and m.created_at >= me.joined_at
                     order by m.created_at desc limit 1) lm on true
  where public.is_staff()
  order by coalesce(lm.created_at, c.created_at) desc
$$;

-------------------------------------------------------------------------------
-- Storage: a private bucket, one folder per conversation and sender
-------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('chat-files', 'chat-files', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = 26214400;

-- upload into a conversation you belong to, in your own folder
create policy zoo_chat_files_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-files'
              and public.is_member(public.try_uuid(split_part(name, '/', 1)))
              and split_part(name, '/', 2) = auth.uid()::text);
-- open a file only if you can read the message it belongs to
create policy zoo_chat_files_read on storage.objects for select to authenticated
  using (bucket_id = 'chat-files'
         and exists (select 1 from public.message_files f
                     where f.path = objects.name and public.can_read_message(f.conversation_id, f.created_at)));
-- you can always see what you uploaded yourself (this also lets you cancel an upload before sending)
create policy zoo_chat_files_own on storage.objects for select to authenticated
  using (bucket_id = 'chat-files'
         and split_part(name, '/', 2) = auth.uid()::text
         and public.is_member(public.try_uuid(split_part(name, '/', 1))));
-- delete only your own uploads
create policy zoo_chat_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'chat-files' and split_part(name, '/', 2) = auth.uid()::text);

-------------------------------------------------------------------------------
-- Permissions
-------------------------------------------------------------------------------
revoke execute on function public.try_uuid(text), public.chat_send_files(uuid, text, jsonb), public.chat_inbox()
  from public, anon, authenticated;
grant execute on function public.try_uuid(text), public.chat_send_files(uuid, text, jsonb), public.chat_inbox()
  to authenticated;
revoke execute on function public.chat_remove_message(uuid) from public, anon;
grant execute on function public.chat_remove_message(uuid) to authenticated;
