-- Reading comments. Students cannot read other people's profiles, so every read is a function
-- that adds the author's name and whether they are staff, and leaves out what the caller may not
-- see. Only names and words leave the database: never an email or a mobile number, and a user
-- id only to staff (to open the student's page).

-- The columns every reader returns for a comment, for the ids given. The caller has already
-- decided these are comments the person may see.
create or replace function private.comment_rows(p_ids uuid[])
returns table (
  id uuid,
  parent_id uuid,
  body text,
  created_at timestamptz,
  edited_at timestamptz,
  author_name text,
  author_is_staff boolean,
  is_mine boolean,
  is_private boolean,
  is_hidden boolean,
  is_pinned boolean,
  reported_by_me boolean,
  open_reports integer,
  user_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.id,
    c.parent_id,
    c.body,
    c.created_at,
    c.edited_at,
    coalesce(
      nullif(trim(p.full_name), ''),
      case when s.user_id is not null then 'The centre' else 'A student' end
    ),
    s.user_id is not null,
    c.user_id = auth.uid(),
    c.is_private,
    c.is_hidden,
    c.is_pinned,
    exists (
      select 1 from public.comment_reports r
      where r.comment_id = c.id and r.user_id = auth.uid()
    ),
    -- Reports staff have not looked at yet. Students are never told how many.
    case when private.is_staff() then (
      select count(*)::integer from public.comment_reports r
      where r.comment_id = c.id and r.resolved_at is null
    ) else 0 end,
    case when private.is_staff() then c.user_id end
  from public.comments c
  left join public.profiles p on p.id = c.user_id
  left join public.staff s on s.user_id = c.user_id
  where c.id = any (p_ids);
$$;

revoke all on function private.comment_rows(uuid[]) from public;

-- The comments on a video ('lesson') or a test: the newest p_limit threads (pinned ones first)
-- with all their replies, as flat rows. thread_total and comment_total count everything the
-- caller may see there, for "Show more" and the heading. No rows when the caller may not read
-- comments there (a test that has not closed, a video they cannot open).
create or replace function public.comment_feed(
  p_target_type text,
  p_target_id uuid,
  p_limit integer default 30
)
returns table (
  id uuid,
  parent_id uuid,
  body text,
  created_at timestamptz,
  edited_at timestamptz,
  author_name text,
  author_is_staff boolean,
  is_mine boolean,
  is_private boolean,
  is_hidden boolean,
  is_pinned boolean,
  reported_by_me boolean,
  open_reports integer,
  user_id uuid,
  thread_total integer,
  comment_total integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with target as materialized (
    select t.lesson_id, t.test_id
    from (
      select
        case when p_target_type = 'lesson' then p_target_id end as lesson_id,
        case when p_target_type = 'test' then p_target_id end as test_id
    ) t
    where private.can_comment_on(t.lesson_id, t.test_id)
  ),
  threads as materialized (
    select c.id, c.is_pinned, c.created_at
    from public.comments c
    join target t on c.lesson_id = t.lesson_id or c.test_id = t.test_id
    where c.parent_id is null
      and private.can_see_comment(c.user_id, c.is_private, c.is_hidden)
  ),
  replies as materialized (
    -- The thread is already one the caller sees, so a reply is only left out when it is hidden
    -- or by someone they hid.
    select r.id, r.parent_id
    from public.comments r
    join threads t on t.id = r.parent_id
    where private.can_see_comment(r.user_id, false, r.is_hidden)
  ),
  page as materialized (
    select t.id
    from threads t
    order by t.is_pinned desc, t.created_at desc
    limit greatest(1, least(coalesce(p_limit, 30), 200))
  )
  select
    v.*,
    (select count(*)::integer from threads),
    (select count(*)::integer from threads) + (select count(*)::integer from replies)
  from private.comment_rows(array(
    select p.id from page p
    union all
    select r.id from replies r where r.parent_id in (select p.id from page p)
  )) v;
$$;

-- One thread: the comment p_comment_id belongs to, with its replies, and what it is on (for
-- "Open the video"). p_comment_id may be the comment itself or any reply in it. No rows when the
-- caller may not see the thread.
create or replace function public.comment_thread(p_comment_id uuid)
returns table (
  id uuid,
  parent_id uuid,
  body text,
  created_at timestamptz,
  edited_at timestamptz,
  author_name text,
  author_is_staff boolean,
  is_mine boolean,
  is_private boolean,
  is_hidden boolean,
  is_pinned boolean,
  reported_by_me boolean,
  open_reports integer,
  user_id uuid,
  target_type text,
  target_id uuid,
  target_title text,
  course_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  with root as materialized (
    select r.*
    from public.comments c
    join public.comments r on r.id = coalesce(c.parent_id, c.id)
    where c.id = p_comment_id
      and private.can_comment_on(r.lesson_id, r.test_id)
      and private.can_see_comment(r.user_id, r.is_private, r.is_hidden)
  )
  select
    v.*,
    case when root.lesson_id is not null then 'lesson' else 'test' end,
    coalesce(root.lesson_id, root.test_id),
    coalesce(
      (select l.title from public.lessons l where l.id = root.lesson_id),
      (select t.title from public.tests t where t.id = root.test_id),
      ''
    ),
    root.course_id
  from root
  cross join lateral private.comment_rows(array(
    select root.id
    union all
    select c.id
    from public.comments c
    where c.parent_id = root.id and private.can_see_comment(c.user_id, false, c.is_hidden)
  )) v;
$$;

-- Staff: threads across every video and test, the most recently active first.
--   'unanswered'  a student's comment no member of staff has replied to (and that is not hidden)
--   'reported'    a thread holding a comment with reports staff have not looked at
--   'private'     doubts asked privately
--   anything else every thread
create or replace function public.admin_comment_threads(
  p_filter text default 'all',
  p_limit integer default 100
)
returns table (
  id uuid,
  body text,
  created_at timestamptz,
  last_activity_at timestamptz,
  author_name text,
  author_is_staff boolean,
  user_id uuid,
  target_type text,
  target_id uuid,
  target_title text,
  is_private boolean,
  is_hidden boolean,
  is_pinned boolean,
  reply_count integer,
  staff_replied boolean,
  open_reports integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with threads as (
    select
      c.*,
      exists (select 1 from public.staff s where s.user_id = c.user_id) as by_staff,
      (select count(*)::integer from public.comments r where r.parent_id = c.id) as reply_count,
      exists (
        select 1
        from public.comments r
        join public.staff s on s.user_id = r.user_id
        where r.parent_id = c.id
      ) as staff_replied,
      (
        select count(*)::integer
        from public.comment_reports x
        join public.comments k on k.id = x.comment_id
        where x.resolved_at is null and (k.id = c.id or k.parent_id = c.id)
      ) as open_reports,
      greatest(
        c.created_at,
        (select max(r.created_at) from public.comments r where r.parent_id = c.id)
      ) as last_activity_at
    from public.comments c
    where c.parent_id is null and private.is_staff()
  )
  select
    t.id,
    t.body,
    t.created_at,
    t.last_activity_at,
    coalesce(
      nullif(trim(p.full_name), ''),
      case when t.by_staff then 'The centre' else 'A student' end
    ),
    t.by_staff,
    t.user_id,
    case when t.lesson_id is not null then 'lesson' else 'test' end,
    coalesce(t.lesson_id, t.test_id),
    coalesce(
      (select l.title from public.lessons l where l.id = t.lesson_id),
      (select x.title from public.tests x where x.id = t.test_id),
      ''
    ),
    t.is_private,
    t.is_hidden,
    t.is_pinned,
    t.reply_count,
    t.staff_replied,
    t.open_reports
  from threads t
  left join public.profiles p on p.id = t.user_id
  where case p_filter
    when 'unanswered' then not t.by_staff and not t.staff_replied and not t.is_hidden
    when 'reported' then t.open_reports > 0
    when 'private' then t.is_private
    else true
  end
  order by t.last_activity_at desc
  limit greatest(1, least(coalesce(p_limit, 100), 500));
$$;

-- Staff: how many threads wait for a reply, and how many hold a report to look at.
create or replace function public.admin_comment_counts()
returns table (unanswered integer, reported integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (
      select count(*)::integer
      from public.comments c
      where c.parent_id is null
        and not c.is_hidden
        and not exists (select 1 from public.staff s where s.user_id = c.user_id)
        and not exists (
          select 1
          from public.comments r
          join public.staff s on s.user_id = r.user_id
          where r.parent_id = c.id
        )
    ),
    (
      select count(distinct coalesce(k.parent_id, k.id))::integer
      from public.comment_reports x
      join public.comments k on k.id = x.comment_id
      where x.resolved_at is null
    )
  where private.is_staff();
$$;

revoke all on function public.comment_feed(text, uuid, integer) from public, anon;
revoke all on function public.comment_thread(uuid) from public, anon;
revoke all on function public.admin_comment_threads(text, integer) from public, anon;
revoke all on function public.admin_comment_counts() from public, anon;
grant execute on function public.comment_feed(text, uuid, integer) to authenticated;
grant execute on function public.comment_thread(uuid) to authenticated;
grant execute on function public.admin_comment_threads(text, integer) to authenticated;
grant execute on function public.admin_comment_counts() to authenticated;
