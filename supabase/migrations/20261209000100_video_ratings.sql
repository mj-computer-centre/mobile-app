-- Stars for a video: a student gives a video one to five stars, and may change or take them
-- back. Under the video everyone sees the average and how many gave stars; the centre sees the
-- same per video in its library, so it knows which classes to record again.
--
-- Who gave which stars is nobody's to read: the table has row-level security and no grants, and
-- the three functions below are the only way in. They hand out an average, a count, and to each
-- person their own stars.

create table public.lesson_ratings (
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  stars smallint not null constraint lesson_ratings_stars_check check (stars between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create index lesson_ratings_lesson_idx on public.lesson_ratings (lesson_id);

create trigger lesson_ratings_set_updated_at before update on public.lesson_ratings
  for each row execute function private.set_updated_at();

alter table public.lesson_ratings enable row level security;
revoke all on public.lesson_ratings from anon, authenticated;
grant all on public.lesson_ratings to service_role;

-- The video, if the caller may open it: a student who has given their mobile number, through a
-- published course (the same rule as opening the lesson itself); staff always.
create function private.ratable_video(p_lesson_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select l.id from public.lessons l
  where l.id = p_lesson_id
    and l.kind = 'video'
    and (private.is_staff() or (private.can_learn() and private.lesson_is_visible(l.id)));
$$;

revoke all on function private.ratable_video(uuid) from public;
grant execute on function private.ratable_video(uuid) to authenticated, service_role;

-- A video's stars: the average (two decimals; null with no stars yet), how many people gave
-- stars, and the caller's own (null when they gave none).
create function public.lesson_rating(p_lesson_id uuid)
returns table (average numeric, ratings integer, mine integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    perform private.fail('not_signed_in');
  end if;
  if private.ratable_video(p_lesson_id) is null then
    perform private.fail('lesson_not_found');
  end if;
  return query
  select
    round(avg(r.stars), 2),
    count(*)::integer,
    (max(r.stars) filter (where r.user_id = auth.uid()))::integer
  from public.lesson_ratings r
  where r.lesson_id = p_lesson_id;
end;
$$;

-- Gives the video stars (1 to 5), or takes them back (null). Answers with the video's stars as
-- they stand afterwards, so the screen needs no second request.
create function public.rate_lesson(p_lesson_id uuid, p_stars integer)
returns table (average numeric, ratings integer, mine integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    perform private.fail('not_signed_in');
  end if;
  if private.ratable_video(p_lesson_id) is null then
    perform private.fail('lesson_not_found');
  end if;
  if p_stars is null then
    delete from public.lesson_ratings r where r.user_id = v_user and r.lesson_id = p_lesson_id;
  elsif p_stars between 1 and 5 then
    insert into public.lesson_ratings as r (user_id, lesson_id, stars)
    values (v_user, p_lesson_id, p_stars)
    on conflict (user_id, lesson_id) do update set stars = excluded.stars
    where r.stars <> excluded.stars;
  else
    perform private.fail('invalid_rating');
  end if;
  return query select * from public.lesson_rating(p_lesson_id);
end;
$$;

-- Staff: every video that has stars, with its average and how many gave them. No names.
create function public.lesson_rating_totals()
returns table (lesson_id uuid, average numeric, ratings integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select private.is_staff()) then
    perform private.fail('staff_only');
  end if;
  return query
  select r.lesson_id, round(avg(r.stars), 2), count(*)::integer
  from public.lesson_ratings r
  group by r.lesson_id;
end;
$$;

revoke all on function public.lesson_rating(uuid) from public, anon;
revoke all on function public.rate_lesson(uuid, integer) from public, anon;
revoke all on function public.lesson_rating_totals() from public, anon;
grant execute on function public.lesson_rating(uuid) to authenticated;
grant execute on function public.rate_lesson(uuid, integer) to authenticated;
grant execute on function public.lesson_rating_totals() to authenticated;
