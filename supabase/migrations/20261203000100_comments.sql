-- Comments under videos and tests: students ask doubts; the centre and other students answer.
--
--   lessons (videos) ─┐
--   tests ────────────┴──< comments ──< comments (replies, one level)
--   comments ──< comment_reports          auth.users ──< comment_blocks >── auth.users
--
-- The owner's choices (3 December 2026); the behaviour is in docs/architecture/comments.md:
-- - Public by default. "Ask the teacher privately" makes a thread only its author and staff see.
-- - One level of replies, like YouTube: a reply to a reply joins the same thread.
-- - Comments show at once. Any student can report one; three reports hide it until staff look.
--   Staff hide, restore, delete and pin. A student can hide everything one person writes.
-- - Text only, up to 1,000 characters, at most 10 an hour for a student.
-- - A test's comments open when it closes, and, while it can still be taken late, only to
--   students who have finished it: nobody reads answers before taking the test.
-- - Before a first comment a student accepts the comment rules (Google Play asks this, and
--   reporting and blocking, of every app where people post).
--
-- Nobody reads or writes these tables directly. Every read goes through a function that adds the
-- author's name and leaves out what the caller may not see (20261203000300_comments_reading.sql);
-- every write goes through a function here, or in 20261203000200_comments_moderation.sql.

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  -- What it is on: a video or a test, exactly one. A reply repeats its thread's.
  lesson_id uuid references public.lessons (id) on delete cascade,
  test_id uuid references public.tests (id) on delete cascade,
  -- The course the author was in, so a notification can open the video there.
  course_id uuid references public.courses (id) on delete set null,
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Null for a comment. For a reply, the comment it sits under (never another reply).
  parent_id uuid references public.comments (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  -- Asked privately: only the author and staff see the thread.
  is_private boolean not null default false,
  -- Hidden by staff, or by three reports until staff look. The author still sees it, marked.
  is_hidden boolean not null default false,
  is_pinned boolean not null default false,
  -- When staff last hid, restored or cleared it. Once set, reports no longer hide it by themselves.
  reviewed_at timestamptz,
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  constraint comments_one_target check (num_nonnulls(lesson_id, test_id) = 1),
  constraint comments_pinned_shape
    check (not is_pinned or (parent_id is null and not is_private and not is_hidden))
);

comment on table public.comments is 'Comments and replies on videos and tests. Read and written only through functions.';

create index comments_lesson_id_idx on public.comments (lesson_id, created_at desc)
  where lesson_id is not null and parent_id is null;
create index comments_test_id_idx on public.comments (test_id, created_at desc)
  where test_id is not null and parent_id is null;
create index comments_parent_id_idx on public.comments (parent_id, created_at)
  where parent_id is not null;
create index comments_user_id_idx on public.comments (user_id, created_at desc);

create table public.comment_reports (
  comment_id uuid not null references public.comments (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  -- Set when staff have looked at the comment. A student reports a comment once, ever.
  resolved_at timestamptz,
  primary key (comment_id, user_id)
);

-- "Hide this person's comments": the caller no longer sees what blocked_user_id writes.
create table public.comment_blocks (
  -- Its own id, so the list of hidden people never gives out anyone's user id.
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  blocked_user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint comment_blocks_once unique (user_id, blocked_user_id),
  constraint comment_blocks_not_self check (user_id <> blocked_user_id)
);

create index comment_blocks_blocked_user_id_idx on public.comment_blocks (blocked_user_id);

-- Who has accepted the comment rules, and when.
create table public.comment_rules_accepted (
  user_id uuid primary key references auth.users (id) on delete cascade,
  accepted_at timestamptz not null default now()
);

alter table public.comments enable row level security;
alter table public.comment_reports enable row level security;
alter table public.comment_blocks enable row level security;
alter table public.comment_rules_accepted enable row level security;

-- No policies and no grants: the functions below and in the next two migrations are the only way in.
revoke all on public.comments, public.comment_reports, public.comment_blocks,
  public.comment_rules_accepted from anon, authenticated;
grant all on public.comments, public.comment_reports, public.comment_blocks,
  public.comment_rules_accepted to service_role;

-- A reply takes its thread's target and privacy, and never sits under another reply. Checked
-- here as well as in reply_to_comment, so a row added any other way keeps the shape.
create or replace function private.enforce_comment_shape()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parent public.comments;
begin
  if new.parent_id is null then
    return new;
  end if;
  select * into v_parent from public.comments where id = new.parent_id;
  if v_parent.parent_id is not null then
    perform private.fail('comment_action_not_allowed');
  end if;
  new.lesson_id := v_parent.lesson_id;
  new.test_id := v_parent.test_id;
  new.course_id := v_parent.course_id;
  new.is_private := v_parent.is_private;
  new.is_pinned := false;
  return new;
end;
$$;

revoke all on function private.enforce_comment_shape() from public;

create trigger comments_enforce_shape
  before insert on public.comments
  for each row execute function private.enforce_comment_shape();

-- Who may comment where --------------------------------------------------------------------

-- Whether the caller may read and write comments on a video or a test at all.
create or replace function private.can_comment_on(p_lesson_id uuid, p_test_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when auth.uid() is null then false
    when private.is_staff() then
      exists (select 1 from public.lessons l where l.id = p_lesson_id and l.kind = 'video')
      or exists (select 1 from public.tests t where t.id = p_test_id)
    when not private.can_learn() then false
    when p_lesson_id is not null then
      exists (select 1 from public.lessons l where l.id = p_lesson_id and l.kind = 'video')
      and private.lesson_is_visible(p_lesson_id)
    else exists (
      -- A closed test. While late attempts are on, only once the student has finished theirs.
      select 1
      from public.tests t
      where t.id = p_test_id
        and t.is_published
        and now() >= t.ends_at
        and (
          not t.allow_late
          or exists (
            select 1
            from public.test_attempts a
            where a.test_id = t.id
              and a.user_id = auth.uid()
              and (a.submitted_at is not null or now() > a.deadline_at)
          )
        )
    )
  end;
$$;

-- Whether the caller sees one comment of a thread they can reach. Staff see everything; a
-- student sees their own, and other people's unless private, hidden, or by someone they hid.
create or replace function private.can_see_comment(p_author uuid, p_private boolean, p_hidden boolean)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_staff()
    or p_author = auth.uid()
    or (
      not p_private
      and not p_hidden
      and not exists (
        select 1
        from public.comment_blocks b
        where b.user_id = auth.uid() and b.blocked_user_id = p_author
      )
    );
$$;

-- The text as it is saved: trimmed, 1 to 1,000 characters.
create or replace function private.clean_comment_body(p_body text)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_body text := btrim(coalesce(p_body, ''), E' \t\n\r');
begin
  if v_body = '' or char_length(v_body) > 1000 then
    perform private.fail('invalid_comment');
  end if;
  return v_body;
end;
$$;

-- What a student must pass before writing: signed in, a mobile number, the rules accepted, and
-- fewer than 10 comments in the last hour. Staff only need to be signed in.
create or replace function private.require_commenter()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    perform private.fail('not_signed_in');
  end if;
  if private.is_staff() then
    return;
  end if;
  if not private.can_learn() then
    perform private.fail('mobile_required');
  end if;
  if not exists (select 1 from public.comment_rules_accepted r where r.user_id = auth.uid()) then
    perform private.fail('comment_rules_required');
  end if;
  if (
    select count(*)
    from public.comments c
    where c.user_id = auth.uid() and c.created_at > now() - interval '1 hour'
  ) >= 10 then
    perform private.fail('comment_rate_limited');
  end if;
end;
$$;

revoke all on function private.can_comment_on(uuid, uuid) from public;
revoke all on function private.can_see_comment(uuid, boolean, boolean) from public;
revoke all on function private.clean_comment_body(text) from public;
revoke all on function private.require_commenter() from public;

-- Writing -----------------------------------------------------------------------------------

-- "I agree" on the comment rules. Asked once, before a student's first comment.
create or replace function public.accept_comment_rules()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    perform private.fail('not_signed_in');
  end if;
  insert into public.comment_rules_accepted (user_id) values (auth.uid())
  on conflict (user_id) do nothing;
end;
$$;

-- A new comment on a video ('lesson') or a test. Returns its id.
create or replace function public.post_comment(
  p_target_type text,
  p_target_id uuid,
  p_body text,
  p_is_private boolean default false,
  p_course_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lesson_id uuid := case when p_target_type = 'lesson' then p_target_id end;
  v_test_id uuid := case when p_target_type = 'test' then p_target_id end;
  v_body text;
  v_id uuid;
begin
  perform private.require_commenter();
  if not private.can_comment_on(v_lesson_id, v_test_id) then
    perform private.fail('comments_closed');
  end if;
  v_body := private.clean_comment_body(p_body);

  insert into public.comments (lesson_id, test_id, course_id, user_id, body, is_private)
  values (
    v_lesson_id,
    v_test_id,
    -- Kept only when it is a real course; a test has its own page.
    case when v_lesson_id is not null
      then (select c.id from public.courses c where c.id = p_course_id) end,
    auth.uid(),
    v_body,
    -- Staff have nobody to ask privately.
    coalesce(p_is_private, false) and not private.is_staff()
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- A reply in the thread of p_comment_id (a reply to a reply joins the same thread). Returns
-- its id.
create or replace function public.reply_to_comment(p_comment_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_root public.comments;
  v_body text;
  v_id uuid;
begin
  perform private.require_commenter();

  select r.* into v_root
  from public.comments c
  join public.comments r on r.id = coalesce(c.parent_id, c.id)
  where c.id = p_comment_id;
  if not found
     or not private.can_comment_on(v_root.lesson_id, v_root.test_id)
     or not private.can_see_comment(v_root.user_id, v_root.is_private, v_root.is_hidden) then
    perform private.fail('comment_not_found');
  end if;
  -- A hidden thread takes no more replies from students, its author included.
  if v_root.is_hidden and not private.is_staff() then
    perform private.fail('comments_closed');
  end if;
  v_body := private.clean_comment_body(p_body);

  insert into public.comments (lesson_id, test_id, user_id, parent_id, body)
  values (v_root.lesson_id, v_root.test_id, auth.uid(), v_root.id, v_body)
  returning id into v_id;
  return v_id;
end;
$$;

-- The author changes their own words. Marked as edited when the words did change. A student's
-- new words are not the words staff pinned or cleared: the comment is unpinned, and reports can
-- hide it again.
create or replace function public.edit_comment(p_comment_id uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_body text;
  v_staff boolean := private.is_staff();
begin
  if auth.uid() is null then
    perform private.fail('not_signed_in');
  end if;
  v_body := private.clean_comment_body(p_body);
  -- Every expression on the right reads the row as it was before this update.
  update public.comments
  set edited_at = case when body is distinct from v_body then now() else edited_at end,
      is_pinned = is_pinned and (v_staff or body is not distinct from v_body),
      reviewed_at = case when v_staff or body is not distinct from v_body then reviewed_at end,
      body = v_body
  where id = p_comment_id and user_id = auth.uid();
  if not found then
    perform private.fail('comment_not_found');
  end if;
end;
$$;

-- The author, or staff, deletes a comment. Deleting a comment deletes its replies.
create or replace function public.delete_comment(p_comment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    perform private.fail('not_signed_in');
  end if;
  delete from public.comments
  where id = p_comment_id and (user_id = auth.uid() or private.is_staff());
  if not found then
    perform private.fail('comment_not_found');
  end if;
end;
$$;

revoke all on function public.accept_comment_rules() from public, anon;
revoke all on function public.post_comment(text, uuid, text, boolean, uuid) from public, anon;
revoke all on function public.reply_to_comment(uuid, text) from public, anon;
revoke all on function public.edit_comment(uuid, text) from public, anon;
revoke all on function public.delete_comment(uuid) from public, anon;
grant execute on function public.accept_comment_rules() to authenticated;
grant execute on function public.post_comment(text, uuid, text, boolean, uuid) to authenticated;
grant execute on function public.reply_to_comment(uuid, text) to authenticated;
grant execute on function public.edit_comment(uuid, text) to authenticated;
grant execute on function public.delete_comment(uuid) to authenticated;
