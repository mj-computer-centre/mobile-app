-- Messages from the centre: staff write one message and every student hears of it at once
-- (the owner asked for it, 29 December 2026).
--
-- A message is a heading and a few lines. It shows in everyone's bell, as unread, and on Home
-- while it is new. Each student's phone is also sent it as a notification, by the push-message
-- edge function, when the app has been given a Firebase project (docs/operations/supabase.md).
-- Unlike a notice, a message is not kept up on Home: it is news, read once.
--
--   centre_messages        the messages; signed-in people read them, staff write and delete
--   centre_message_reads   who has read which; read and written only through the functions
--   push_devices           the phones that can be sent a notification: a token Google gives the
--                          app, and whose phone it is. Read only by the edge function.
--
-- Nobody is told of a message from before their account: a student who signs up today does
-- not find a pile of old ones unread. They can still read them.

create table public.centre_messages (
  id uuid primary key default gen_random_uuid(),
  title text not null constraint centre_messages_title_check
    check (char_length(btrim(title)) between 1 and 80),
  body text not null default '' constraint centre_messages_body_check
    check (char_length(body) <= 1000),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  -- What push-message did: when it sent the notifications, to how many phones, and how many
  -- could not be reached. Null and 0 until it has run (or when no Firebase project is set up).
  pushed_at timestamptz,
  push_sent integer not null default 0 check (push_sent >= 0),
  push_failed integer not null default 0 check (push_failed >= 0)
);

comment on table public.centre_messages is 'Messages from the centre to every student: in the bell, on Home while new, and as a phone notification.';

create index centre_messages_created_at_idx on public.centre_messages (created_at desc);
create index centre_messages_created_by_idx on public.centre_messages (created_by)
  where created_by is not null;

create table public.centre_message_reads (
  user_id uuid not null references auth.users (id) on delete cascade,
  message_id uuid not null references public.centre_messages (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (user_id, message_id)
);

create index centre_message_reads_message_id_idx on public.centre_message_reads (message_id);

create table public.push_devices (
  -- The token Firebase Cloud Messaging gives the app on one phone. It names the phone's copy of
  -- the app, nothing else, and changes when the app is reinstalled.
  token text primary key constraint push_devices_token_check
    check (char_length(token) between 20 and 4096 and token !~ '[[:space:]]'),
  -- Whose phone it is now: the last person signed in on it.
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null default 'android' constraint push_devices_platform_check
    check (platform in ('android')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

comment on table public.push_devices is 'Phones that can be sent a notification. Written through register_push_device and unregister_push_device; read only by the push-message edge function.';

create index push_devices_user_id_idx on public.push_devices (user_id);

-- Access ---------------------------------------------------------------------------------------------

alter table public.centre_messages enable row level security;
alter table public.centre_message_reads enable row level security;
alter table public.push_devices enable row level security;

revoke all on public.centre_messages, public.centre_message_reads, public.push_devices
  from anon, authenticated;
grant select, insert, delete on public.centre_messages to authenticated;
grant all on public.centre_messages, public.centre_message_reads, public.push_devices
  to service_role;

create policy "centre_messages: signed-in people read"
  on public.centre_messages for select to authenticated
  using (true);
create policy "centre_messages: staff write"
  on public.centre_messages for insert to authenticated
  with check ((select private.is_staff()) and created_by = (select auth.uid()));
create policy "centre_messages: staff delete"
  on public.centre_messages for delete to authenticated
  using ((select private.is_staff()));

-- Whoever sends a message has read it: it does not wait in their own bell.
create function private.sender_has_read()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.created_by is not null then
    insert into public.centre_message_reads (user_id, message_id)
    values (new.created_by, new.id)
    on conflict do nothing;
  end if;
  return null;
end;
$$;

revoke all on function private.sender_has_read() from public;

create trigger centre_messages_sender_has_read after insert on public.centre_messages
  for each row execute function private.sender_has_read();

-- Reading --------------------------------------------------------------------------------------------

-- The newest messages, with whether the caller has read each. One from before their account
-- counts as read.
create function public.my_centre_messages(p_limit integer default 50)
returns table (
  id uuid,
  title text,
  body text,
  created_at timestamptz,
  is_read boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.id,
    m.title,
    m.body,
    m.created_at,
    r.message_id is not null or m.created_at < p.created_at
  from public.centre_messages m
  join public.profiles p on p.id = auth.uid()
  left join public.centre_message_reads r on r.message_id = m.id and r.user_id = p.id
  order by m.created_at desc, m.id
  limit greatest(1, least(coalesce(p_limit, 50), 200));
$$;

-- The messages the caller has not read: they count on the bell.
create function public.my_unread_centre_message_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from public.centre_messages m
  join public.profiles p on p.id = auth.uid()
  where m.created_at >= p.created_at
    and not exists (
      select 1 from public.centre_message_reads r
      where r.message_id = m.id and r.user_id = p.id
    );
$$;

create function public.mark_centre_message_read(p_message_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.centre_message_reads (user_id, message_id)
  select auth.uid(), m.id from public.centre_messages m
  where m.id = p_message_id and auth.uid() is not null
  on conflict do nothing;
$$;

create function public.mark_all_centre_messages_read()
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.centre_message_reads (user_id, message_id)
  select p.id, m.id
  from public.profiles p
  join public.centre_messages m on m.created_at >= p.created_at
  where p.id = auth.uid()
  on conflict do nothing;
$$;

-- Phones -----------------------------------------------------------------------------------------------

-- This phone can be sent notifications, for the caller. A phone that changes hands (another
-- student signs in on it) becomes the new person's.
create function public.register_push_device(p_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    perform private.fail('not_signed_in');
  end if;
  insert into public.push_devices (token, user_id)
  values (p_token, auth.uid())
  on conflict (token) do update
    set user_id = excluded.user_id, last_seen_at = now();
end;
$$;

-- Signing out: this phone is no longer the caller's to send to.
create function public.unregister_push_device(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_devices where token = p_token and user_id = auth.uid();
$$;

revoke all on function public.my_centre_messages(integer) from public, anon;
revoke all on function public.my_unread_centre_message_count() from public, anon;
revoke all on function public.mark_centre_message_read(uuid) from public, anon;
revoke all on function public.mark_all_centre_messages_read() from public, anon;
revoke all on function public.register_push_device(text) from public, anon;
revoke all on function public.unregister_push_device(text) from public, anon;
grant execute on function public.my_centre_messages(integer) to authenticated;
grant execute on function public.my_unread_centre_message_count() to authenticated;
grant execute on function public.mark_centre_message_read(uuid) to authenticated;
grant execute on function public.mark_all_centre_messages_read() to authenticated;
grant execute on function public.register_push_device(text) to authenticated;
grant execute on function public.unregister_push_device(text) to authenticated;
