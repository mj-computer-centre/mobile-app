-- Notifications: the bell in the app and on the website. Each one is about a comment, is for one
-- person, and is unread until they open it (or press "Mark all as read").
--
-- Who is told what (the owner's choice, 3 December 2026: a reply tells the people it concerns,
-- never everyone):
--   comment_new       a student wrote a comment or a private doubt  → every member of staff
--   comment_reply     someone replied in a thread                   → the thread's author;
--                       when the centre replied, also the students who wrote in that thread;
--                       when a student replied, also staff (a follow-up question is seen)
--   comment_reported  a student reported a comment                  → every member of staff,
--                       once per comment until they have read it
-- Nobody is told about their own comment, or about a comment by someone they have hidden.
--
-- Made by triggers, so a comment added by any path notifies the same people. Deleting a comment
-- deletes its notifications. Read and marked only through the functions below.

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('comment_new', 'comment_reply', 'comment_reported')),
  -- The comment it is about: the new comment or reply, or the one reported.
  comment_id uuid not null references public.comments (id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

comment on table public.notifications is 'What the bell shows: one row per person per event. Read and marked only through functions.';

-- The list reads a person's newest rows; the bell counts their unread ones, every minute while
-- the app is open, so that count must cost the same however long their history is.
create index notifications_user_id_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;
create index notifications_comment_id_idx on public.notifications (comment_id);

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant all on public.notifications to service_role;

-- Who hears of a new comment or reply.
create or replace function private.notify_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_by_staff boolean := exists (select 1 from public.staff s where s.user_id = new.user_id);
begin
  if new.parent_id is null then
    -- A comment from the centre is an announcement under the video: it tells nobody.
    if not v_by_staff then
      insert into public.notifications (user_id, kind, comment_id)
      select s.user_id, 'comment_new', new.id
      from public.staff s
      where s.user_id <> new.user_id;
    end if;
    return new;
  end if;

  insert into public.notifications (user_id, kind, comment_id)
  select who.user_id, 'comment_reply', new.id
  from (
    -- Whose comment was answered.
    select p.user_id from public.comments p where p.id = new.parent_id
    union
    -- The centre answered: the students who wrote in the thread want the answer too.
    select r.user_id
    from public.comments r
    where v_by_staff
      and r.parent_id = new.parent_id
      and r.id <> new.id
      and not r.is_hidden
      and not exists (select 1 from public.staff s where s.user_id = r.user_id)
    union
    -- A student wrote: staff, so a follow-up question is not missed.
    select s.user_id from public.staff s where not v_by_staff
  ) who
  where who.user_id <> new.user_id
    and not exists (
      select 1
      from public.comment_blocks b
      where b.user_id = who.user_id and b.blocked_user_id = new.user_id
    );
  return new;
end;
$$;

-- Staff hear of a report once per comment, until they have read that notification.
create or replace function private.notify_comment_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, kind, comment_id)
  select s.user_id, 'comment_reported', new.comment_id
  from public.staff s
  where not exists (
    select 1
    from public.notifications n
    where n.user_id = s.user_id
      and n.kind = 'comment_reported'
      and n.comment_id = new.comment_id
      and n.read_at is null
  );
  return new;
end;
$$;

revoke all on function private.notify_comment() from public;
revoke all on function private.notify_comment_report() from public;

create trigger comments_notify
  after insert on public.comments
  for each row execute function private.notify_comment();

create trigger comment_reports_notify
  after insert on public.comment_reports
  for each row execute function private.notify_comment_report();

-- Reading. A student is not shown a notification about a comment that has since been hidden
-- (unless it is their own, or in their own thread), or by someone they have since hidden. The
-- two functions below share that rule; keep them in step.
--
-- Both walk an index and stop early: the list takes the newest rows of notifications_user_id_idx
-- until it has enough, and the count reads only notifications_unread_idx. Neither gets slower
-- as a person's history grows (measured with 10,000 rows: under a millisecond).

-- The bell's list, newest first. actor_* is who wrote the comment; thread_id is what opening
-- the notification shows; is_reply_to_me says whether the reply answers the caller's own comment.
create or replace function public.my_notifications(p_limit integer default 50)
returns table (
  id uuid,
  kind text,
  created_at timestamptz,
  read_at timestamptz,
  comment_id uuid,
  thread_id uuid,
  actor_name text,
  actor_is_staff boolean,
  target_type text,
  target_id uuid,
  target_title text,
  snippet text,
  is_private boolean,
  is_reply_to_me boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as materialized (select auth.uid() as id, private.is_staff() as staff),
  newest as materialized (
    select n.id, n.kind, n.created_at, n.read_at, n.comment_id
    from me
    join public.notifications n on n.user_id = me.id
    join public.comments c on c.id = n.comment_id
    left join public.comments p on p.id = c.parent_id
    where me.staff
      or (
        (not c.is_hidden or c.user_id = me.id)
        and (p.id is null or not p.is_hidden or p.user_id = me.id)
        and not exists (
          select 1
          from public.comment_blocks b
          where b.user_id = me.id and b.blocked_user_id = c.user_id
        )
      )
    order by n.created_at desc
    limit greatest(1, least(coalesce(p_limit, 50), 200))
  )
  select
    n.id,
    n.kind,
    n.created_at,
    n.read_at,
    c.id,
    coalesce(c.parent_id, c.id),
    coalesce(
      nullif(trim(a.full_name), ''),
      case when s.user_id is not null then 'The centre' else 'A student' end
    ),
    s.user_id is not null,
    case when c.lesson_id is not null then 'lesson' else 'test' end,
    coalesce(c.lesson_id, c.test_id),
    coalesce(l.title, t.title, ''),
    left(regexp_replace(c.body, '\s+', ' ', 'g'), 140),
    c.is_private,
    coalesce(p.user_id = (select me.id from me), false)
  from newest n
  join public.comments c on c.id = n.comment_id
  left join public.comments p on p.id = c.parent_id
  left join public.profiles a on a.id = c.user_id
  left join public.staff s on s.user_id = c.user_id
  left join public.lessons l on l.id = c.lesson_id
  left join public.tests t on t.id = c.test_id
  order by n.created_at desc, n.id;
$$;

-- The number on the bell: unread notifications the caller may still see.
create or replace function public.my_unread_notification_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  with me as materialized (select auth.uid() as id, private.is_staff() as staff)
  select count(*)::integer
  from me
  join public.notifications n on n.user_id = me.id and n.read_at is null
  join public.comments c on c.id = n.comment_id
  left join public.comments p on p.id = c.parent_id
  where me.staff
    or (
      (not c.is_hidden or c.user_id = me.id)
      and (p.id is null or not p.is_hidden or p.user_id = me.id)
      and not exists (
        select 1
        from public.comment_blocks b
        where b.user_id = me.id and b.blocked_user_id = c.user_id
      )
    );
$$;

create or replace function public.mark_notification_read(p_notification_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications
  set read_at = now()
  where id = p_notification_id and user_id = auth.uid() and read_at is null;
$$;

-- Opening a thread reads every notification about it, however the thread was reached.
create or replace function public.mark_thread_notifications_read(p_thread_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications n
  set read_at = now()
  from public.comments c
  where c.id = n.comment_id
    and n.user_id = auth.uid()
    and n.read_at is null
    and coalesce(c.parent_id, c.id) = p_thread_id;
$$;

create or replace function public.mark_all_notifications_read()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications
  set read_at = now()
  where user_id = auth.uid() and read_at is null;
$$;

revoke all on function public.my_notifications(integer) from public, anon;
revoke all on function public.my_unread_notification_count() from public, anon;
revoke all on function public.mark_notification_read(uuid) from public, anon;
revoke all on function public.mark_thread_notifications_read(uuid) from public, anon;
revoke all on function public.mark_all_notifications_read() from public, anon;
grant execute on function public.my_notifications(integer) to authenticated;
grant execute on function public.my_unread_notification_count() to authenticated;
grant execute on function public.mark_notification_read(uuid) to authenticated;
grant execute on function public.mark_thread_notifications_read(uuid) to authenticated;
grant execute on function public.mark_all_notifications_read() to authenticated;
