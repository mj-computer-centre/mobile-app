-- Building the content tree: add, remove and reorder what a course or group holds.
--
-- p_parent_type is 'course' or 'section' (a unit, lesson or chapter). p_item_type is 'course',
-- 'section', 'lesson' (a video or PDF) or 'test'. Each function locks the parent row first, so
-- two admins editing the same place at once are serialised instead of colliding on positions.
-- The older functions (attach_section, attach_lesson…) are rewritten on top of these, so the
-- admin screens of builds released before this change keep working.

-- Whether an item may go into a parent: it exists, levels only go down, and a course never ends
-- up inside itself.
create or replace function private.check_content_item(
  p_parent_type text,
  p_parent_id uuid,
  p_item_type text,
  p_item_id uuid
)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_parent_level public.section_level;
  v_item_level public.section_level;
begin
  if p_parent_type = 'section' then
    select level into v_parent_level from public.sections where id = p_parent_id;
  end if;

  if p_item_type = 'course' then
    if p_parent_type <> 'course' then
      perform private.fail('level_not_allowed');
    end if;
    if not exists (select 1 from public.courses where id = p_item_id) then
      perform private.fail('course_not_found');
    end if;
    if p_item_id = p_parent_id or exists (
      with recursive down (id, depth) as (
        select p_item_id, 0
        union
        select ci.child_course_id, d.depth + 1
        from down d
        join public.course_items ci on ci.course_id = d.id
        where ci.child_course_id is not null and d.depth < 8
      )
      select 1 from down where id = p_parent_id
    ) then
      perform private.fail('content_loop');
    end if;
  elsif p_item_type = 'section' then
    select level into v_item_level from public.sections where id = p_item_id;
    if not found then
      perform private.fail('section_not_found');
    end if;
    if p_parent_type = 'section'
       and private.level_rank(v_item_level) <= private.level_rank(v_parent_level) then
      perform private.fail('level_not_allowed');
    end if;
  elsif p_item_type = 'lesson' then
    if not exists (select 1 from public.lessons where id = p_item_id) then
      perform private.fail('lesson_not_found');
    end if;
  elsif p_item_type = 'test' then
    if not exists (select 1 from public.tests where id = p_item_id) then
      perform private.fail('test_not_found');
    end if;
  else
    perform private.fail('invalid_content');
  end if;
end;
$$;

-- Locks the parent and checks it exists.
create or replace function private.lock_content_parent(p_parent_type text, p_parent_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_parent_type = 'course' then
    perform 1 from public.courses where id = p_parent_id for update;
    if not found then
      perform private.fail('course_not_found');
    end if;
  elsif p_parent_type = 'section' then
    perform 1 from public.sections where id = p_parent_id for update;
    if not found then
      perform private.fail('section_not_found');
    end if;
  else
    perform private.fail('invalid_content');
  end if;
end;
$$;

-- Positions 0, 1, 2… again after something was taken out.
create or replace function private.renumber_content(p_parent_type text, p_parent_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_parent_type = 'course' then
    update public.course_items ci
    set position = ranked.new_position
    from (
      select id, (row_number() over (order by position) - 1)::integer as new_position
      from public.course_items where course_id = p_parent_id
    ) ranked
    where ci.id = ranked.id and ci.position <> ranked.new_position;
  else
    update public.section_items si
    set position = ranked.new_position
    from (
      select id, (row_number() over (order by position) - 1)::integer as new_position
      from public.section_items where section_id = p_parent_id
    ) ranked
    where si.id = ranked.id and si.position <> ranked.new_position;
  end if;
end;
$$;

-- Adds items at the end, in the order given, skipping any already there. Returns how many were
-- added.
create or replace function public.add_content(
  p_parent_type text,
  p_parent_id uuid,
  p_item_type text,
  p_item_ids uuid[]
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item uuid;
  v_next integer;
  v_added integer;
begin
  perform private.require_staff();
  perform private.lock_content_parent(p_parent_type, p_parent_id);
  if coalesce(cardinality(p_item_ids), 0) = 0 then
    return 0;
  end if;
  if cardinality(p_item_ids) > 500 then
    perform private.fail('too_many_items');
  end if;
  foreach v_item in array p_item_ids loop
    perform private.check_content_item(p_parent_type, p_parent_id, p_item_type, v_item);
  end loop;

  if p_parent_type = 'course' then
    select coalesce(max(position) + 1, 0) into v_next
    from public.course_items where course_id = p_parent_id;

    with wanted as (
      select x as item_id, min(o) as first_seen
      from unnest(p_item_ids) with ordinality as t(x, o)
      where not exists (
        select 1 from public.course_items ci
        where ci.course_id = p_parent_id
          and case p_item_type
                when 'course' then ci.child_course_id
                when 'section' then ci.section_id
                when 'lesson' then ci.lesson_id
                else ci.test_id
              end = x
      )
      group by x
    )
    insert into public.course_items (course_id, position, child_course_id, section_id, lesson_id, test_id)
    select p_parent_id,
           (v_next + row_number() over (order by first_seen) - 1)::integer,
           case when p_item_type = 'course' then item_id end,
           case when p_item_type = 'section' then item_id end,
           case when p_item_type = 'lesson' then item_id end,
           case when p_item_type = 'test' then item_id end
    from wanted;
  else
    select coalesce(max(position) + 1, 0) into v_next
    from public.section_items where section_id = p_parent_id;

    with wanted as (
      select x as item_id, min(o) as first_seen
      from unnest(p_item_ids) with ordinality as t(x, o)
      where not exists (
        select 1 from public.section_items si
        where si.section_id = p_parent_id
          and case p_item_type
                when 'section' then si.child_section_id
                when 'lesson' then si.lesson_id
                else si.test_id
              end = x
      )
      group by x
    )
    insert into public.section_items (section_id, position, child_section_id, lesson_id, test_id)
    select p_parent_id,
           (v_next + row_number() over (order by first_seen) - 1)::integer,
           case when p_item_type = 'section' then item_id end,
           case when p_item_type = 'lesson' then item_id end,
           case when p_item_type = 'test' then item_id end
    from wanted;
  end if;

  get diagnostics v_added = row_count;
  return v_added;
end;
$$;

-- Takes one entry out of a parent (the block itself stays in the library).
create or replace function public.remove_content(p_parent_type text, p_parent_id uuid, p_entry_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  perform private.lock_content_parent(p_parent_type, p_parent_id);
  if p_parent_type = 'course' then
    delete from public.course_items where id = p_entry_id and course_id = p_parent_id;
  else
    delete from public.section_items where id = p_entry_id and section_id = p_parent_id;
  end if;
  perform private.renumber_content(p_parent_type, p_parent_id);
end;
$$;

-- p_entry_ids must list exactly the parent's current entries, in the new order.
create or replace function public.reorder_content(p_parent_type text, p_parent_id uuid, p_entry_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  perform private.require_staff();
  perform private.lock_content_parent(p_parent_type, p_parent_id);

  if p_parent_type = 'course' then
    select count(*) into v_count from public.course_items where course_id = p_parent_id;
  else
    select count(*) into v_count from public.section_items where section_id = p_parent_id;
  end if;

  if coalesce(cardinality(p_entry_ids), 0) <> (select count(distinct x) from unnest(p_entry_ids) x)
     or coalesce(cardinality(p_entry_ids), 0) <> v_count
     or exists (
       select 1 from unnest(p_entry_ids) x
       where not exists (
         select 1 from public.course_items where p_parent_type = 'course' and course_id = p_parent_id and id = x
         union all
         select 1 from public.section_items where p_parent_type = 'section' and section_id = p_parent_id and id = x
       )
     ) then
    perform private.fail('order_mismatch');
  end if;

  if p_parent_type = 'course' then
    update public.course_items ci
    set position = (o.ordinality - 1)::integer
    from unnest(p_entry_ids) with ordinality as o(entry_id, ordinality)
    where ci.course_id = p_parent_id and ci.id = o.entry_id;
  else
    update public.section_items si
    set position = (o.ordinality - 1)::integer
    from unnest(p_entry_ids) with ordinality as o(entry_id, ordinality)
    where si.section_id = p_parent_id and si.id = o.entry_id;
  end if;
end;
$$;

-- Creates a unit, lesson or chapter inside a parent in one step. Returns the new group's id.
create or replace function public.create_group(
  p_parent_type text,
  p_parent_id uuid,
  p_level public.section_level,
  p_title text,
  p_description text default ''
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform private.require_staff();
  perform private.lock_content_parent(p_parent_type, p_parent_id);
  if p_title is null or char_length(btrim(p_title)) not between 1 and 120
     or char_length(coalesce(p_description, '')) > 500 then
    perform private.fail('invalid_content');
  end if;
  insert into public.sections (title, description, level)
  values (btrim(p_title), btrim(coalesce(p_description, '')), p_level)
  returning id into v_id;
  perform public.add_content(p_parent_type, p_parent_id, 'section', array[v_id]);
  return v_id;
end;
$$;

-- The older functions, on the tree -------------------------------------------------------------

create or replace function public.attach_section(p_course_id uuid, p_section_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_position integer;
begin
  perform public.add_content('course', p_course_id, 'section', array[p_section_id]);
  select position into v_position
  from public.course_items where course_id = p_course_id and section_id = p_section_id;
  return v_position;
end;
$$;

create or replace function public.detach_section(p_course_id uuid, p_section_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  perform 1 from public.courses where id = p_course_id for update;
  delete from public.course_items where course_id = p_course_id and section_id = p_section_id;
  perform private.renumber_content('course', p_course_id);
end;
$$;

-- Reorders the units placed straight in the course; other entries keep their places.
create or replace function public.reorder_course_sections(p_course_id uuid, p_section_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  perform 1 from public.courses where id = p_course_id for update;

  if coalesce(cardinality(p_section_ids), 0) <> (select count(distinct x) from unnest(p_section_ids) x)
     or (select count(*) from public.course_items where course_id = p_course_id and section_id is not null)
        <> coalesce(cardinality(p_section_ids), 0)
     or exists (
       select 1 from unnest(p_section_ids) x
       where not exists (
         select 1 from public.course_items where course_id = p_course_id and section_id = x
       )
     ) then
    perform private.fail('order_mismatch');
  end if;

  with slots as (
    select position, row_number() over (order by position) as n
    from public.course_items where course_id = p_course_id and section_id is not null
  ),
  wanted as (
    select x as section_id, o as n from unnest(p_section_ids) with ordinality as t(x, o)
  )
  update public.course_items ci
  set position = s.position
  from wanted w
  join slots s on s.n = w.n
  where ci.course_id = p_course_id and ci.section_id = w.section_id;
end;
$$;

create or replace function public.attach_lesson(p_section_id uuid, p_lesson_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_position integer;
begin
  perform public.add_content('section', p_section_id, 'lesson', array[p_lesson_id]);
  select position into v_position
  from public.section_items where section_id = p_section_id and lesson_id = p_lesson_id;
  return v_position;
end;
$$;

create or replace function public.attach_lessons(p_section_id uuid, p_lesson_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
begin
  return public.add_content('section', p_section_id, 'lesson', p_lesson_ids);
end;
$$;

create or replace function public.detach_lesson(p_section_id uuid, p_lesson_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  perform 1 from public.sections where id = p_section_id for update;
  delete from public.section_items where section_id = p_section_id and lesson_id = p_lesson_id;
  perform private.renumber_content('section', p_section_id);
end;
$$;

-- Reorders the videos and PDFs placed straight in the group; other entries keep their places.
create or replace function public.reorder_section_lessons(p_section_id uuid, p_lesson_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  perform 1 from public.sections where id = p_section_id for update;

  if coalesce(cardinality(p_lesson_ids), 0) <> (select count(distinct x) from unnest(p_lesson_ids) x)
     or (select count(*) from public.section_items where section_id = p_section_id and lesson_id is not null)
        <> coalesce(cardinality(p_lesson_ids), 0)
     or exists (
       select 1 from unnest(p_lesson_ids) x
       where not exists (
         select 1 from public.section_items where section_id = p_section_id and lesson_id = x
       )
     ) then
    perform private.fail('order_mismatch');
  end if;

  with slots as (
    select position, row_number() over (order by position) as n
    from public.section_items where section_id = p_section_id and lesson_id is not null
  ),
  wanted as (
    select x as lesson_id, o as n from unnest(p_lesson_ids) with ordinality as t(x, o)
  )
  update public.section_items si
  set position = s.position
  from wanted w
  join slots s on s.n = w.n
  where si.section_id = p_section_id and si.lesson_id = w.lesson_id;
end;
$$;

revoke all on function private.check_content_item(text, uuid, text, uuid) from public;
revoke all on function private.lock_content_parent(text, uuid) from public;
revoke all on function private.renumber_content(text, uuid) from public;
revoke all on function public.add_content(text, uuid, text, uuid[]) from public, anon;
revoke all on function public.remove_content(text, uuid, uuid) from public, anon;
revoke all on function public.reorder_content(text, uuid, uuid[]) from public, anon;
revoke all on function public.create_group(text, uuid, public.section_level, text, text) from public, anon;
grant execute on function public.add_content(text, uuid, text, uuid[]) to authenticated;
grant execute on function public.remove_content(text, uuid, uuid) to authenticated;
grant execute on function public.reorder_content(text, uuid, uuid[]) to authenticated;
grant execute on function public.create_group(text, uuid, public.section_level, text, text) to authenticated;
