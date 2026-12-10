-- Notices on the Home screen: what the centre wants every student to read first ("Today's
-- class", "Update the app"). Staff write them in the admin panel; they show inside the greeting
-- at the top of Home, in the app and on the website after sign-in. They take the place of the
-- picture banners, which sat badly on the page.
--
-- A notice is a heading, a few lines, a look, and optionally one button: the app's Play Store
-- page, a course, or a web address. It can be for the Android app only or the website only (an
-- "update the app" notice means nothing in a browser), and can take itself down at a set time.

create table public.home_notices (
  id uuid primary key default gen_random_uuid(),
  title text not null constraint home_notices_title_check
    check (char_length(btrim(title)) between 1 and 80),
  body text not null default '' constraint home_notices_body_check
    check (char_length(body) <= 400),
  -- Its icon and colour in the app.
  kind text not null default 'info' constraint home_notices_kind_check
    check (kind in ('info', 'class', 'important', 'update')),
  -- What its button opens; 'none' is a notice without a button.
  link_kind text not null default 'none' constraint home_notices_link_kind_check
    check (link_kind in ('none', 'store', 'course', 'url')),
  -- Deleting the course leaves the notice, without its button.
  course_id uuid references public.courses (id) on delete set null,
  link_url text constraint home_notices_link_url_check
    check (char_length(link_url) <= 500 and link_url ~ '^https://[^[:space:]]+$'),
  -- The words on the button; null uses the app's own for that kind of link.
  link_label text constraint home_notices_link_label_check
    check (char_length(btrim(link_label)) between 1 and 30),
  -- 'all': the app and the website. 'app': the Android app only. 'web': the website only.
  audience text not null default 'all' constraint home_notices_audience_check
    check (audience in ('all', 'app', 'web')),
  -- Students stop seeing it at this time; null stays until staff switch it off.
  ends_at timestamptz,
  is_active boolean not null default true,
  -- The order on Home, lowest first. A new notice is put before all the others (see the trigger).
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- A web address goes with a web link and with nothing else; a course only with a course link.
  constraint home_notices_link_matches check (
    (link_kind = 'url') = (link_url is not null)
    and (link_kind = 'course' or course_id is null)
  )
);

create index home_notices_position_idx on public.home_notices (position, created_at desc);
create index home_notices_course_id_idx on public.home_notices (course_id)
  where course_id is not null;

create trigger home_notices_set_updated_at before update on public.home_notices
  for each row execute function private.set_updated_at();

-- A new notice goes to the top: it is what the centre has just written. Staff change the order
-- afterwards with reorder_home_notices. Runs with the owner's rights so that it sees every
-- notice, though only staff can insert at all.
create function private.home_notice_goes_first()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.position := coalesce((select min(n.position) from public.home_notices n), 1) - 1;
  return new;
end;
$$;

revoke all on function private.home_notice_goes_first() from public;

create trigger home_notices_go_first before insert on public.home_notices
  for each row execute function private.home_notice_goes_first();

-- Access: signed-in people read the notices that are showing; staff read and change them all.
-- Nothing for visitors: what a visitor reads is listed in supabase/tests/07_public_site.test.sql.
alter table public.home_notices enable row level security;
revoke all on public.home_notices from anon, authenticated;
grant select, insert, update, delete on public.home_notices to authenticated;
grant all on public.home_notices to service_role;

create policy "home_notices: showing for students, all for staff"
  on public.home_notices for select to authenticated
  using (
    (select private.is_staff())
    or (is_active and (ends_at is null or ends_at > now()))
  );
create policy "home_notices: staff insert" on public.home_notices for insert to authenticated
  with check ((select private.is_staff()));
create policy "home_notices: staff update" on public.home_notices for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "home_notices: staff delete" on public.home_notices for delete to authenticated
  using ((select private.is_staff()));

-- Puts the notices in the order given. Runs as the caller, so row-level security lets only
-- staff change anything; the ids must be every notice, once each.
create function public.reorder_home_notices(p_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not (select private.is_staff()) then
    perform private.fail('staff_only');
  end if;
  if coalesce(array_length(p_ids, 1), 0) <> (select count(*) from public.home_notices)
    or (select count(distinct id) from unnest(p_ids) as id) <> coalesce(array_length(p_ids, 1), 0)
    or exists (select 1 from unnest(p_ids) as id
               where id not in (select n.id from public.home_notices n))
  then
    perform private.fail('order_mismatch');
  end if;
  update public.home_notices n
  set position = ordered.ordinality - 1
  from unnest(p_ids) with ordinality as ordered(id, ordinality)
  where n.id = ordered.id and n.position <> ordered.ordinality - 1;
end;
$$;

revoke all on function public.reorder_home_notices(uuid[]) from public, anon;
grant execute on function public.reorder_home_notices(uuid[]) to authenticated;

-- The banners leave Home. Newer builds no longer ask for them; builds from before this still
-- show whichever are switched on, so those are switched off. Nothing is deleted: the rows and
-- their pictures stay, and the table stays for those builds to read.
update public.banners set is_active = false where is_active;
