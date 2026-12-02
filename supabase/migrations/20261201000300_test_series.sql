-- Test series: a named set of tests, in the centre's order ("ADCA practice series: 10 tests").
--
--   test_series ──< test_series_items >── tests
--
-- A series only groups tests. Each test keeps its own window, duration, attempt and score, and
-- still shows on its own in the Tests tab. A test can sit in any number of series; a student
-- takes it once and that attempt counts wherever it appears. The tests open on their own
-- schedule: a series does not make students take them in order.
--
-- Students see published series, and in them only published tests. Visitors to the website see
-- a published series' name, description and how many tests it holds (public_test_series), never
-- the tests themselves. Staff change a series' tests only through the functions below, which keep
-- positions gap-free.

create table public.test_series (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  is_published boolean not null default false,
  -- Place in the list. Set on insert (at the end) and changed only through reorder_test_series.
  position integer not null default 0 check (position >= 0),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.test_series is 'Named sets of tests. Grouping only: each test keeps its own window, attempt and score.';

create table public.test_series_items (
  series_id uuid not null references public.test_series (id) on delete cascade,
  -- Deleting a test takes it out of every series. The positions left behind may have a gap until
  -- the series is next changed; they are only ever used for order.
  test_id uuid not null references public.tests (id) on delete cascade,
  position integer not null check (position >= 0),
  created_at timestamptz not null default now(),
  primary key (series_id, test_id),
  -- Deferred so a reorder can permute positions inside one statement.
  constraint test_series_items_position_unique unique (series_id, position)
    deferrable initially deferred
);

create index test_series_items_test_id_idx on public.test_series_items (test_id);

create trigger test_series_set_updated_at
  before update on public.test_series
  for each row execute function private.set_updated_at();

-- A new series goes to the end of the list.
create or replace function private.place_new_test_series()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.position := coalesce((select max(position) + 1 from public.test_series), 0);
  return new;
end;
$$;

revoke all on function private.place_new_test_series() from public;

create trigger test_series_place_new
  before insert on public.test_series
  for each row execute function private.place_new_test_series();

-- Row-level security ----------------------------------------------------------------------------

alter table public.test_series enable row level security;
alter table public.test_series_items enable row level security;

revoke all on public.test_series, public.test_series_items from anon, authenticated;
grant select, insert, update, delete on public.test_series to authenticated;
grant select on public.test_series_items to authenticated;
grant all on public.test_series, public.test_series_items to service_role;

create policy "test_series: published for students, all for staff"
  on public.test_series for select to authenticated
  using (is_published or (select private.is_staff()));

create policy "test_series: staff insert" on public.test_series for insert to authenticated
  with check ((select private.is_staff()));
create policy "test_series: staff update" on public.test_series for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "test_series: staff delete" on public.test_series for delete to authenticated
  using ((select private.is_staff()));

-- The subqueries run under the student's own policies: published series, published tests.
create policy "test_series_items: published tests of published series, all for staff"
  on public.test_series_items for select to authenticated
  using (
    (select private.is_staff())
    or (
      series_id in (select s.id from public.test_series s where s.is_published)
      and test_id in (select t.id from public.tests t where t.is_published)
    )
  );

-- Changing what a series holds (staff) --------------------------------------------------------

create or replace function private.lock_test_series(p_series_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.test_series where id = p_series_id for update;
  if not found then
    perform private.fail('series_not_found');
  end if;
end;
$$;

create or replace function private.renumber_test_series_items(p_series_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.test_series_items i
  set position = o.new_position
  from (
    select test_id, (row_number() over (order by position, created_at) - 1)::integer as new_position
    from public.test_series_items
    where series_id = p_series_id
  ) o
  where i.series_id = p_series_id and i.test_id = o.test_id and i.position <> o.new_position;
$$;

revoke all on function private.lock_test_series(uuid) from public;
revoke all on function private.renumber_test_series_items(uuid) from public;

-- Adds tests to the end of a series, in the order given. Tests already in it stay where they are.
create or replace function public.add_tests_to_series(p_series_id uuid, p_test_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_next integer;
  v_test_id uuid;
begin
  perform private.require_staff();
  perform private.lock_test_series(p_series_id);

  if exists (
    select 1 from unnest(p_test_ids) x where not exists (select 1 from public.tests where id = x)
  ) then
    perform private.fail('test_not_found');
  end if;
  if (
    select count(*) from (
      select test_id from public.test_series_items where series_id = p_series_id
      union
      select x from unnest(p_test_ids) x
    ) everything
  ) > 200 then
    perform private.fail('too_many_tests_in_series');
  end if;

  perform private.renumber_test_series_items(p_series_id);
  select coalesce(max(position) + 1, 0) into v_next
  from public.test_series_items where series_id = p_series_id;

  foreach v_test_id in array coalesce(p_test_ids, '{}') loop
    insert into public.test_series_items (series_id, test_id, position)
    values (p_series_id, v_test_id, v_next)
    on conflict (series_id, test_id) do nothing;
    if found then
      v_next := v_next + 1;
    end if;
  end loop;
end;
$$;

create or replace function public.remove_test_from_series(p_series_id uuid, p_test_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  perform private.lock_test_series(p_series_id);
  delete from public.test_series_items where series_id = p_series_id and test_id = p_test_id;
  perform private.renumber_test_series_items(p_series_id);
end;
$$;

-- p_test_ids must list exactly the series' current tests, in the new order.
create or replace function public.reorder_series_tests(p_series_id uuid, p_test_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  perform private.lock_test_series(p_series_id);

  if coalesce(cardinality(p_test_ids), 0) <> (select count(distinct x) from unnest(p_test_ids) x)
     or coalesce(cardinality(p_test_ids), 0)
        <> (select count(*) from public.test_series_items where series_id = p_series_id)
     or exists (
       select 1 from unnest(p_test_ids) x
       where not exists (
         select 1 from public.test_series_items where series_id = p_series_id and test_id = x
       )
     ) then
    perform private.fail('order_mismatch');
  end if;

  update public.test_series_items i
  set position = (o.ordinality - 1)::integer
  from unnest(p_test_ids) with ordinality as o(test_id, ordinality)
  where i.series_id = p_series_id and i.test_id = o.test_id;
end;
$$;

-- p_series_ids must list exactly every series, in the new order.
create or replace function public.reorder_test_series(p_series_ids uuid[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  -- One reorder at a time: lock every row being renumbered.
  perform 1 from public.test_series for update;

  if coalesce(cardinality(p_series_ids), 0) <> (select count(distinct x) from unnest(p_series_ids) x)
     or coalesce(cardinality(p_series_ids), 0) <> (select count(*) from public.test_series)
     or exists (
       select 1 from unnest(p_series_ids) x
       where not exists (select 1 from public.test_series where id = x)
     ) then
    perform private.fail('order_mismatch');
  end if;

  update public.test_series s
  set position = (o.ordinality - 1)::integer
  from unnest(p_series_ids) with ordinality as o(series_id, ordinality)
  where s.id = o.series_id and s.position <> (o.ordinality - 1)::integer;
end;
$$;

revoke all on function public.add_tests_to_series(uuid, uuid[]) from public, anon;
revoke all on function public.remove_test_from_series(uuid, uuid) from public, anon;
revoke all on function public.reorder_series_tests(uuid, uuid[]) from public, anon;
revoke all on function public.reorder_test_series(uuid[]) from public, anon;
grant execute on function public.add_tests_to_series(uuid, uuid[]) to authenticated;
grant execute on function public.remove_test_from_series(uuid, uuid) to authenticated;
grant execute on function public.reorder_series_tests(uuid, uuid[]) to authenticated;
grant execute on function public.reorder_test_series(uuid[]) to authenticated;

-- The public website --------------------------------------------------------------------------

-- Published series that hold at least one published test: name, description and how many tests.
-- Never which tests, their questions or their times (those need sign-in).
create or replace function public.public_test_series()
returns table (id uuid, title text, description text, test_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.title, s.description, count(t.id)::integer
  from public.test_series s
  join public.test_series_items i on i.series_id = s.id
  join public.tests t on t.id = i.test_id and t.is_published
  where s.is_published
  group by s.id, s.title, s.description, s.position, s.created_at
  order by s.position, s.created_at;
$$;

revoke all on function public.public_test_series() from public;
grant execute on function public.public_test_series() to anon, authenticated;
