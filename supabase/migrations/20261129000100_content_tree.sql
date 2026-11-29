-- Content tree: courses, units, lessons and chapters, with videos, notes and tests at any level.
--
-- Shape (docs/architecture/data-model.md, ADR 0014):
--   course ──< course_items  >── a course, a unit/lesson/chapter, a video or PDF, or a test
--   group  ──< section_items >── a smaller group, a video or PDF, or a test
-- A group is a row of `sections` with a level: unit, lesson or chapter. Every block is made
-- once and can sit in many places. Each parent's items share one gap-free run of positions, so
-- groups, videos, notes and tests mix in the order the centre teaches them. Levels only go down
-- (a unit can hold lessons and chapters, a lesson can hold chapters); a course can hold anything,
-- including other courses (ADCA = DCA + DFA + DDTP).
--
-- The older tables `course_sections` and `section_lessons` stay, filled from this tree, so the
-- Android build released before this change keeps showing every course: its top groups, each
-- with every video and PDF below it in one list.

create type public.section_level as enum ('unit', 'lesson', 'chapter');

alter table public.sections
  add column level public.section_level not null default 'unit';

-- Unit 1, lesson 2, chapter 3: a group may only hold groups of a higher number.
create or replace function private.level_rank(p_level public.section_level)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_level when 'unit' then 1 when 'lesson' then 2 else 3 end;
$$;

create table public.course_items (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  position integer not null check (position >= 0),
  child_course_id uuid references public.courses (id) on delete cascade,
  section_id uuid references public.sections (id) on delete cascade,
  lesson_id uuid references public.lessons (id) on delete cascade,
  test_id uuid references public.tests (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint course_items_one_child
    check (num_nonnulls(child_course_id, section_id, lesson_id, test_id) = 1),
  constraint course_items_not_self check (child_course_id is distinct from course_id),
  -- Deferred so a reorder can permute positions inside one statement.
  constraint course_items_position_unique unique (course_id, position) deferrable initially deferred,
  -- A block appears once in a parent. NULLs never clash, so each column only limits its own kind.
  constraint course_items_course_unique unique (course_id, child_course_id),
  constraint course_items_section_unique unique (course_id, section_id),
  constraint course_items_lesson_unique unique (course_id, lesson_id),
  constraint course_items_test_unique unique (course_id, test_id)
);

create table public.section_items (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.sections (id) on delete cascade,
  position integer not null check (position >= 0),
  child_section_id uuid references public.sections (id) on delete cascade,
  lesson_id uuid references public.lessons (id) on delete cascade,
  test_id uuid references public.tests (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint section_items_one_child
    check (num_nonnulls(child_section_id, lesson_id, test_id) = 1),
  constraint section_items_not_self check (child_section_id is distinct from section_id),
  constraint section_items_position_unique unique (section_id, position) deferrable initially deferred,
  constraint section_items_section_unique unique (section_id, child_section_id),
  constraint section_items_lesson_unique unique (section_id, lesson_id),
  constraint section_items_test_unique unique (section_id, test_id)
);

create index course_items_child_course_id_idx on public.course_items (child_course_id)
  where child_course_id is not null;
create index course_items_section_id_idx on public.course_items (section_id) where section_id is not null;
create index course_items_lesson_id_idx on public.course_items (lesson_id) where lesson_id is not null;
create index course_items_test_id_idx on public.course_items (test_id) where test_id is not null;
create index section_items_child_section_id_idx on public.section_items (child_section_id)
  where child_section_id is not null;
create index section_items_lesson_id_idx on public.section_items (lesson_id) where lesson_id is not null;
create index section_items_test_id_idx on public.section_items (test_id) where test_id is not null;

-- What is already there: a course's units, then its tests; each unit's videos and PDFs.
insert into public.course_items (course_id, position, section_id)
select course_id, position, section_id from public.course_sections;

insert into public.course_items (course_id, position, test_id)
select t.course_id,
       coalesce((select max(ci.position) + 1 from public.course_items ci where ci.course_id = t.course_id), 0)
         + (row_number() over (partition by t.course_id order by t.starts_at, t.created_at) - 1)::integer,
       t.id
from public.tests t
where t.course_id is not null;

insert into public.section_items (section_id, position, lesson_id)
select section_id, position, lesson_id from public.section_lessons;

-- The older tables, rebuilt from the tree after every change -----------------------------------

-- Every group's videos and PDFs, including those in groups below it, in teaching order; and every
-- course's groups, including those of courses inside it. Small tables, so a full rebuild is
-- simpler and safer than keeping them in step change by change.
create or replace function private.sync_legacy_catalog()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- `where true`: hosted Postgres may refuse a DELETE without a WHERE clause (pg-safeupdate).
  delete from public.section_lessons where true;
  delete from public.course_sections where true;

  with recursive walk (root_id, node_type, node_id, path) as (
    select s.id, 'section'::text, s.id, array[]::integer[] from public.sections s
    union all
    select w.root_id,
           case when si.child_section_id is not null then 'section' else 'lesson' end,
           coalesce(si.child_section_id, si.lesson_id),
           w.path || si.position
    from walk w
    join public.section_items si on w.node_type = 'section' and si.section_id = w.node_id
    where (si.child_section_id is not null or si.lesson_id is not null)
      and cardinality(w.path) < 8
  ),
  firsts as (
    select root_id, node_id, min(path) as first_path
    from walk where node_type = 'lesson'
    group by root_id, node_id
  )
  insert into public.section_lessons (section_id, lesson_id, position)
  select root_id, node_id,
         (row_number() over (partition by root_id order by first_path) - 1)::integer
  from firsts;

  with recursive walk (root_id, node_type, node_id, path) as (
    select c.id, 'course'::text, c.id, array[]::integer[] from public.courses c
    union all
    select w.root_id,
           case when ci.child_course_id is not null then 'course' else 'section' end,
           coalesce(ci.child_course_id, ci.section_id),
           w.path || ci.position
    from walk w
    join public.course_items ci on w.node_type = 'course' and ci.course_id = w.node_id
    where (ci.child_course_id is not null or ci.section_id is not null)
      and cardinality(w.path) < 8
  ),
  firsts as (
    select root_id, node_id, min(path) as first_path
    from walk where node_type = 'section'
    group by root_id, node_id
  )
  insert into public.course_sections (course_id, section_id, position)
  select root_id, node_id,
         (row_number() over (partition by root_id order by first_path) - 1)::integer
  from firsts;
end;
$$;

create or replace function private.sync_legacy_catalog_trigger()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.sync_legacy_catalog();
  return null;
end;
$$;

revoke all on function private.level_rank(public.section_level) from public;
revoke all on function private.sync_legacy_catalog() from public;
revoke all on function private.sync_legacy_catalog_trigger() from public;
grant execute on function private.level_rank(public.section_level) to authenticated, service_role;

-- Once per statement, also for rows removed because a course, group, video or test was deleted.
create trigger course_items_sync_legacy
  after insert or update or delete on public.course_items
  for each statement execute function private.sync_legacy_catalog_trigger();
create trigger section_items_sync_legacy
  after insert or update or delete on public.section_items
  for each statement execute function private.sync_legacy_catalog_trigger();

select private.sync_legacy_catalog();

-- A test given a course appears at the end of that course -------------------------------------

create or replace function private.place_test_in_course()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.course_id is not null
     and (tg_op = 'INSERT' or new.course_id is distinct from old.course_id)
     and not exists (
       select 1 from public.course_items where course_id = new.course_id and test_id = new.id
     ) then
    perform 1 from public.courses where id = new.course_id for update;
    insert into public.course_items (course_id, position, test_id)
    values (
      new.course_id,
      coalesce((select max(position) + 1 from public.course_items where course_id = new.course_id), 0),
      new.id
    );
  end if;
  return new;
end;
$$;

revoke all on function private.place_test_in_course() from public;

create trigger tests_place_in_course
  after insert or update of course_id on public.tests
  for each row execute function private.place_test_in_course();

-- A group's level must stay between its parents' and its children's ---------------------------

create or replace function private.enforce_section_level()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.level is distinct from old.level and (
    exists (
      select 1 from public.section_items si
      join public.sections parent on parent.id = si.section_id
      where si.child_section_id = new.id
        and private.level_rank(parent.level) >= private.level_rank(new.level)
    )
    or exists (
      select 1 from public.section_items si
      join public.sections child on child.id = si.child_section_id
      where si.section_id = new.id
        and private.level_rank(child.level) <= private.level_rank(new.level)
    )
  ) then
    perform private.fail('level_conflict');
  end if;
  return new;
end;
$$;

revoke all on function private.enforce_section_level() from public;

create trigger sections_enforce_level
  before update of level on public.sections
  for each row execute function private.enforce_section_level();
