-- The centre's branches: Makhdumpur, Paibigha and Kespa (Allipur), each with its address and a
-- Maps link, shown on the Contact page of the app and the website. Phone, WhatsApp, timings and
-- links stay in app_settings: they are the same for every branch.
--
-- app_settings.address and app_settings.map_url are kept for builds before the branches
-- (Android version code 6 and older), which still read them; they now hold the main branch.

create table public.centres (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  address text not null check (char_length(btrim(address)) between 1 and 500),
  map_url text check (char_length(map_url) <= 500 and map_url ~ '^https://'),
  -- The order on the page; the main branch first.
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index centres_position_idx on public.centres (position, created_at);

create trigger centres_set_updated_at before update on public.centres
  for each row execute function private.set_updated_at();

-- Access: the addresses are public information (like app_settings), so anyone reads them,
-- visitors to the website included; only staff change them.
alter table public.centres enable row level security;
revoke all on public.centres from anon, authenticated;
grant select on public.centres to anon, authenticated;
grant insert, update, delete on public.centres to authenticated;
grant all on public.centres to service_role;

create policy "centres: anyone reads" on public.centres for select to anon, authenticated
  using (true);
create policy "centres: staff insert" on public.centres for insert to authenticated
  with check ((select private.is_staff()));
create policy "centres: staff update" on public.centres for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "centres: staff delete" on public.centres for delete to authenticated
  using ((select private.is_staff()));

-- Puts the branches in the order given (the first is the main branch). Runs as the caller, so
-- row-level security lets only staff change anything; the ids must be every branch, once each.
create function public.reorder_centres(p_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if not (select private.is_staff()) then
    perform private.fail('staff_only');
  end if;
  if coalesce(array_length(p_ids, 1), 0) <> (select count(*) from public.centres)
    or (select count(distinct id) from unnest(p_ids) as id) <> coalesce(array_length(p_ids, 1), 0)
    or exists (select 1 from unnest(p_ids) as id where id not in (select c.id from public.centres c))
  then
    perform private.fail('order_mismatch');
  end if;
  update public.centres c
  set position = ordered.ordinality - 1
  from unnest(p_ids) with ordinality as ordered(id, ordinality)
  where c.id = ordered.id and c.position <> ordered.ordinality - 1;
end;
$$;

revoke all on function public.reorder_centres(uuid[]) from public, anon;
grant execute on function public.reorder_centres(uuid[]) to authenticated;

-- The three branches, as the centre lists them. The main branch keeps the Maps link the centre
-- had already saved.
insert into public.centres (name, address, map_url, position)
select 'Makhdumpur Centre',
       'Near Sakari Hospital, opposite road, Station jane ka rasta, Makhdumpur, Jehanabad',
       s.map_url, 0
from public.app_settings s where s.id = 1;

insert into public.centres (name, address, position) values
  ('Paibigha Centre',
   'Tinmuhani–Surya Mandir Road, Kanha Kids Play School ke niche, Paibigha (Gaya)', 1),
  ('Kespa (Allipur) Centre',
   'Near Tara Mai Koyripatti More, Kespa, Allipur, Tekari, Gaya', 2);

-- Older builds show one address: the main branch's.
update public.app_settings
set address = 'Near Sakari Hospital, opposite road, Station jane ka rasta, Makhdumpur, Jehanabad'
where id = 1;
