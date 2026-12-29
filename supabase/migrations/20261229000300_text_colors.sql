-- A text colour for a course, and for a unit, lesson or chapter, beside its background colour
-- (the owner asked for both, 29 December 2026). The centre picks it from the same list of
-- colours; the title of the course's card, or of the group's panel, row and page, takes it.
--
-- As with the background (20261206000100_content_colors.sql), the column holds the colour's
-- name, never a shade, and the app keeps the shades for each theme: a title takes its colour's
-- `ink`, which reads on the plain page and on every colour's background, in both themes
-- (docs/adr/0017-named-colours.md). Null keeps the ordinary text colour. A name a build does not
-- know is shown as none.
--
-- Staff already change these rows and visitors already read published course rows, so the
-- columns need no new access rules.

alter table public.courses
  add column text_color text constraint courses_text_color_check check (text_color ~ '^[a-z]{2,16}$');

alter table public.sections
  add column text_color text constraint sections_text_color_check check (text_color ~ '^[a-z]{2,16}$');

comment on column public.courses.text_color is
  'The name of the colour of the course''s title in the app, or null for the ordinary text colour.';
comment on column public.sections.text_color is
  'The name of the colour of the unit''s, lesson''s or chapter''s title in the app, or null for the ordinary text colour.';

-- The tree gains each course's and group's text colour, as its last column, as in
-- 20261206000100_content_colors.sql: both functions are dropped and made again, and builds from
-- before this are sent the new column and ignore it.

drop function public.course_tree(uuid);

create function public.course_tree(p_course_id uuid)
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
  test_ends_at timestamptz,
  color text,
  text_color text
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
    x.duration_minutes, x.starts_at, x.ends_at,
    coalesce(c.color, s.color),
    coalesce(c.text_color, s.text_color)
  from tree t
  left join public.courses c on t.item_type = 'course' and c.id = t.item_id
  left join public.sections s on t.item_type = 'section' and s.id = t.item_id
  left join public.lessons l on t.item_type = 'lesson' and l.id = t.item_id
  left join public.lessons n on n.id = l.notes_lesson_id
  left join public.tests x on t.item_type = 'test' and x.id = t.item_id
  where coalesce(c.id, s.id, l.id, x.id) is not null
  order by t.key;
$$;

-- The same for the public website's outline: the two colours' names beside each title. Still
-- nothing that plays.
drop function public.public_course_tree(uuid);

create function public.public_course_tree(p_course_id uuid)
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
  test_duration_minutes integer,
  color text,
  text_color text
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
      and exists (select 1 from public.courses pc
                  where pc.id = p_course_id and pc.is_published and not pc.coming_soon)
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
    x.duration_minutes,
    coalesce(c.color, s.color),
    coalesce(c.text_color, s.text_color)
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
