-- Who sees what in the content tree, and how the app and the website read it.
--
-- A student sees every published course, and everything reachable from one: the courses, groups,
-- videos and PDFs inside it at any depth, and the notes attached to those videos. A course kept
-- as a draft still shows inside a published course that contains it. Tests keep their own rule:
-- published ones only. Staff see everything.

-- What a student can reach -----------------------------------------------------------------------

create or replace function private.visible_course_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  with recursive reach (id, depth) as (
    select c.id, 0 from public.courses c where c.is_published
    union
    select ci.child_course_id, r.depth + 1
    from reach r
    join public.course_items ci on ci.course_id = r.id
    where ci.child_course_id is not null and r.depth < 8
  )
  select distinct id from reach;
$$;

create or replace function private.visible_section_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  with recursive reach (id, depth) as (
    select ci.section_id, 0
    from public.course_items ci
    where ci.section_id is not null
      and ci.course_id in (select private.visible_course_ids())
    union
    select si.child_section_id, r.depth + 1
    from reach r
    join public.section_items si on si.section_id = r.id
    where si.child_section_id is not null and r.depth < 8
  )
  select distinct id from reach;
$$;

create or replace function private.visible_lesson_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  with placed as (
    select ci.lesson_id as id
    from public.course_items ci
    where ci.lesson_id is not null and ci.course_id in (select private.visible_course_ids())
    union
    select si.lesson_id
    from public.section_items si
    where si.lesson_id is not null and si.section_id in (select private.visible_section_ids())
  )
  select id from placed
  union
  select l.notes_lesson_id
  from public.lessons l
  join placed p on p.id = l.id
  where l.notes_lesson_id is not null;
$$;

-- The helpers older functions use (public_site_stats, section_lessons' policy), on the tree now.
create or replace function private.section_is_visible(p_section_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_section_id in (select private.visible_section_ids());
$$;

create or replace function private.lesson_is_visible(p_lesson_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_lesson_id in (select private.visible_lesson_ids());
$$;

revoke all on function private.visible_course_ids() from public;
revoke all on function private.visible_section_ids() from public;
revoke all on function private.visible_lesson_ids() from public;
grant execute on function private.visible_course_ids() to authenticated, service_role;
grant execute on function private.visible_section_ids() to authenticated, service_role;
grant execute on function private.visible_lesson_ids() to authenticated, service_role;

-- Policies ---------------------------------------------------------------------------------------

-- `x in (select f())` runs the function once per query, not once per row.
drop policy "courses: published for students, all for staff" on public.courses;
create policy "courses: published or inside a published course, all for staff"
  on public.courses for select to authenticated
  using (
    is_published
    or (select private.is_staff())
    or id in (select private.visible_course_ids())
  );

drop policy "sections: visible through a published course, all for staff" on public.sections;
create policy "sections: visible through a published course, all for staff"
  on public.sections for select to authenticated
  using ((select private.is_staff()) or id in (select private.visible_section_ids()));

drop policy "lessons: visible through a published course, all for staff" on public.lessons;
create policy "lessons: visible through a published course, all for staff"
  on public.lessons for select to authenticated
  using ((select private.is_staff()) or id in (select private.visible_lesson_ids()));

alter table public.course_items enable row level security;
alter table public.section_items enable row level security;

revoke all on public.course_items, public.section_items from anon, authenticated;
-- Changes go through add_content, remove_content and reorder_content, which keep positions
-- gap-free and refuse loops; there are no write policies.
grant select on public.course_items, public.section_items to authenticated;
grant all on public.course_items, public.section_items to service_role;

create policy "course_items: of courses a student can reach, all for staff"
  on public.course_items for select to authenticated
  using ((select private.is_staff()) or course_id in (select private.visible_course_ids()));

create policy "section_items: of groups a student can reach, all for staff"
  on public.section_items for select to authenticated
  using ((select private.is_staff()) or section_id in (select private.visible_section_ids()));

-- Reading a course's tree ------------------------------------------------------------------------

-- One row per place in the tree, at any depth. `key` is the path of item ids from the course
-- down, so a group used twice in one course appears twice with different keys. Runs as the
-- caller: row-level security leaves out what a student may not see (draft tests, for example).
create or replace function public.course_tree(p_course_id uuid)
returns table (
  key text,
  parent_key text,
  depth integer,
  "position" integer,
  item_type text,
  item_id uuid,
  title text,
  description text,
  level public.section_level,
  lesson_kind public.lesson_kind,
  youtube_video_id text,
  duration_seconds integer,
  thumbnail_url text,
  pdf_path text,
  pdf_size_bytes integer,
  notes_id uuid,
  notes_title text,
  notes_pdf_path text,
  notes_size_bytes integer,
  test_duration_minutes integer,
  test_starts_at timestamptz,
  test_ends_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  with recursive edges as (
    select 'course'::text as parent_type, ci.course_id as parent_id, ci.id as entry_id, ci.position,
           case
             when ci.child_course_id is not null then 'course'
             when ci.section_id is not null then 'section'
             when ci.lesson_id is not null then 'lesson'
             else 'test'
           end as item_type,
           coalesce(ci.child_course_id, ci.section_id, ci.lesson_id, ci.test_id) as item_id
    from public.course_items ci
    union all
    select 'section', si.section_id, si.id, si.position,
           case
             when si.child_section_id is not null then 'section'
             when si.lesson_id is not null then 'lesson'
             else 'test'
           end,
           coalesce(si.child_section_id, si.lesson_id, si.test_id)
    from public.section_items si
  ),
  tree as (
    select e.entry_id::text as key, null::text as parent_key, 0 as depth, e.position,
           e.item_type, e.item_id
    from edges e
    where e.parent_type = 'course' and e.parent_id = p_course_id
    union all
    select t.key || '.' || e.entry_id::text, t.key, t.depth + 1, e.position, e.item_type, e.item_id
    from tree t
    join edges e on e.parent_type = t.item_type and e.parent_id = t.item_id
    where t.item_type in ('course', 'section') and t.depth < 8
  )
  select
    t.key, t.parent_key, t.depth, t.position, t.item_type, t.item_id,
    coalesce(c.title, s.title, l.title, x.title),
    coalesce(c.short_description, s.description, x.description, ''),
    s.level,
    l.kind, l.youtube_video_id, l.duration_seconds, l.thumbnail_url, l.pdf_path, l.pdf_size_bytes,
    n.id, n.title, n.pdf_path, n.pdf_size_bytes,
    x.duration_minutes, x.starts_at, x.ends_at
  from tree t
  left join public.courses c on t.item_type = 'course' and c.id = t.item_id
  left join public.sections s on t.item_type = 'section' and s.id = t.item_id
  left join public.lessons l on t.item_type = 'lesson' and l.id = t.item_id
  left join public.lessons n on n.id = l.notes_lesson_id
  left join public.tests x on t.item_type = 'test' and x.id = t.item_id
  where coalesce(c.id, s.id, l.id, x.id) is not null
  order by t.key;
$$;

-- The same tree for the public website, before sign-in: titles, kinds and lengths only, never a
-- YouTube id or a PDF. Published courses and published tests only.
create or replace function public.public_course_tree(p_course_id uuid)
returns table (
  key text,
  parent_key text,
  depth integer,
  "position" integer,
  item_type text,
  title text,
  level public.section_level,
  lesson_kind public.lesson_kind,
  duration_seconds integer,
  has_notes boolean,
  test_duration_minutes integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with recursive edges as (
    select 'course'::text as parent_type, ci.course_id as parent_id, ci.id as entry_id, ci.position,
           case
             when ci.child_course_id is not null then 'course'
             when ci.section_id is not null then 'section'
             when ci.lesson_id is not null then 'lesson'
             else 'test'
           end as item_type,
           coalesce(ci.child_course_id, ci.section_id, ci.lesson_id, ci.test_id) as item_id
    from public.course_items ci
    union all
    select 'section', si.section_id, si.id, si.position,
           case
             when si.child_section_id is not null then 'section'
             when si.lesson_id is not null then 'lesson'
             else 'test'
           end,
           coalesce(si.child_section_id, si.lesson_id, si.test_id)
    from public.section_items si
  ),
  tree as (
    select e.entry_id::text as key, null::text as parent_key, 0 as depth, e.position,
           e.item_type, e.item_id
    from edges e
    where e.parent_type = 'course' and e.parent_id = p_course_id
      and exists (select 1 from public.courses pc where pc.id = p_course_id and pc.is_published)
    union all
    select t.key || '.' || e.entry_id::text, t.key, t.depth + 1, e.position, e.item_type, e.item_id
    from tree t
    join edges e on e.parent_type = t.item_type and e.parent_id = t.item_id
    where t.item_type in ('course', 'section') and t.depth < 8
  )
  select
    t.key, t.parent_key, t.depth, t.position, t.item_type,
    coalesce(c.title, s.title, l.title, x.title),
    s.level,
    l.kind, l.duration_seconds, l.notes_lesson_id is not null,
    x.duration_minutes
  from tree t
  left join public.courses c on t.item_type = 'course' and c.id = t.item_id
  left join public.sections s on t.item_type = 'section' and s.id = t.item_id
  left join public.lessons l on t.item_type = 'lesson' and l.id = t.item_id
  left join public.tests x on t.item_type = 'test' and x.id = t.item_id and x.is_published
  where coalesce(c.id, s.id, l.id, x.id) is not null
  order by t.key;
$$;

revoke all on function public.course_tree(uuid) from public, anon;
revoke all on function public.public_course_tree(uuid) from public;
grant execute on function public.course_tree(uuid) to authenticated;
grant execute on function public.public_course_tree(uuid) to anon, authenticated;

-- How many places use each block, for the library ----------------------------------------------

-- Same columns as before (older builds read them); the counts now include every place: courses
-- and groups.
create or replace view public.section_usage
with (security_invoker = true) as
select
  s.id as section_id,
  ((select count(*) from public.course_items ci where ci.section_id = s.id)
   + (select count(*) from public.section_items si where si.child_section_id = s.id))::integer
    as course_count
from public.sections s;

create or replace view public.lesson_usage
with (security_invoker = true) as
select
  l.id as lesson_id,
  ((select count(*) from public.course_items ci where ci.lesson_id = l.id)
   + (select count(*) from public.section_items si where si.lesson_id = l.id))::integer
    as section_count,
  (select count(*) from public.lessons v where v.notes_lesson_id = l.id)::integer
    as attached_to_video_count
from public.lessons l;
