-- Live classes: a video that is a YouTube live stream. The centre adds the stream's link to a
-- unit like any video; Home then shows "Live now" while it is on, and when it starts before
-- that. When the stream ends YouTube keeps it as an ordinary video under the same link, and the
-- lesson becomes an ordinary video too, in the same place.
--
-- Whether a stream is on is YouTube's to say, not a clock's: the `live-status` function asks
-- YouTube (at most once in 45 seconds, however many students have Home open) and writes what
-- it hears here. The app never decides it.

alter table public.lessons
  -- null for an ordinary video. 'upcoming': a stream that has not started. 'live': on now.
  add column live_status text
    constraint lessons_live_status_check check (live_status in ('upcoming', 'live')),
  -- When it starts (as scheduled on YouTube), or when it did start once it is live.
  add column live_starts_at timestamptz,
  add constraint lessons_live_is_video check (live_status is null or kind = 'video'),
  add constraint lessons_live_start_needs_status
    check (live_starts_at is null or live_status is not null);

create index lessons_live_idx on public.lessons (live_status) where live_status is not null;

-- The live classes the caller can open, with a place to open each from: the first open course
-- (in the centre's order) that holds it. Runs as the caller, so row-level security leaves out
-- what a student may not see. A stream that sits in no open course is not listed.
create function public.live_lessons()
returns table (
  lesson_id uuid,
  title text,
  youtube_video_id text,
  thumbnail_url text,
  live_status text,
  live_starts_at timestamptz,
  course_id uuid,
  course_title text,
  parent_key text
)
language sql
stable
security invoker
set search_path = ''
as $$
  with live as (
    select l.id, l.title, l.youtube_video_id, l.thumbnail_url, l.live_status, l.live_starts_at
    from public.lessons l
    where l.live_status is not null
  ), placed as (
    select distinct on (t.item_id) t.item_id, c.id as course_id, c.title as course_title, t.parent_key
    from public.courses c
    cross join lateral public.course_tree(c.id) t
    -- With nothing live (nearly always), no course's tree is walked at all.
    where exists (select 1 from live)
      and c.is_published and not c.coming_soon
      and t.item_type = 'lesson'
      and t.item_id in (select id from live)
    order by t.item_id, c.sort_order, c.title, t.depth, t.key
  )
  select l.id, l.title, l.youtube_video_id, l.thumbnail_url, l.live_status, l.live_starts_at,
         p.course_id, p.course_title, p.parent_key
  from live l
  join placed p on p.item_id = l.id
  order by (l.live_status = 'live') desc, l.live_starts_at nulls last, l.title;
$$;

revoke all on function public.live_lessons() from public, anon;
grant execute on function public.live_lessons() to authenticated;

-- One row: when YouTube was last asked. The `live-status` function claims a turn through
-- claim_live_check; a turn is given once in 45 seconds, so a class full of students with Home
-- open costs one question to YouTube, not thirty.
create table private.live_check (
  id boolean primary key default true check (id),
  checked_at timestamptz not null default 'epoch'
);
insert into private.live_check default values;

-- Nobody reads or writes the row directly; claim_live_check (which runs as its owner) is the
-- only way to it.
alter table private.live_check enable row level security;
revoke all on private.live_check from public, anon, authenticated;

create function public.claim_live_check()
returns boolean
language sql
security definer
set search_path = ''
as $$
  with claimed as (
    update private.live_check set checked_at = now()
    where checked_at < now() - interval '45 seconds'
    returning 1
  )
  select exists (select 1 from claimed);
$$;

-- Only the function's own client (the service role) may claim a turn.
revoke all on function public.claim_live_check() from public, anon, authenticated;
grant execute on function public.claim_live_check() to service_role;
