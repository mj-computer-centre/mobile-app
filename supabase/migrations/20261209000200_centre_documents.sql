-- Documents for a branch: the centre pastes a Google Drive link (a time table, a syllabus, a
-- fee chart) and chooses the branch it is for, or every branch. Students read it inside the app,
-- in a reader that opens nothing else; it is listed on Home.
--
-- The link itself is not kept: only what kind of Drive item it was and its id there. The app
-- builds the address it opens from those two, so a row can never point the reader at anything
-- but Google Drive's own preview page. Keeping a file from being downloaded is Drive's job (its
-- owner switches off "download, print and copy" for viewers); the app's part is to open only the
-- preview and to refuse every way out of it (docs/architecture/overview.md, "Documents").

create table public.centre_documents (
  id uuid primary key default gen_random_uuid(),
  -- The branch it is for; null for every branch. A branch that is removed takes its documents.
  centre_id uuid references public.centres (id) on delete cascade,
  title text not null
    constraint centre_documents_title_check check (char_length(btrim(title)) between 1 and 120),
  drive_kind text not null
    constraint centre_documents_drive_kind_check
    check (drive_kind in ('file', 'document', 'spreadsheet', 'presentation')),
  drive_id text not null
    constraint centre_documents_drive_id_check check (drive_id ~ '^[A-Za-z0-9_-]{10,100}$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index centre_documents_centre_idx on public.centre_documents (centre_id, created_at desc);

create trigger centre_documents_set_updated_at before update on public.centre_documents
  for each row execute function private.set_updated_at();

-- Access: students who have given their mobile number (the rule for lessons and tests) read the
-- documents that are switched on; staff read and change all of them. A visitor to the website,
-- and an account that has not finished its form, read none.
alter table public.centre_documents enable row level security;
revoke all on public.centre_documents from anon, authenticated;
grant select, insert, update, delete on public.centre_documents to authenticated;
grant all on public.centre_documents to service_role;

create policy "centre_documents: active for students, all for staff"
  on public.centre_documents for select to authenticated
  using ((select private.is_staff()) or (is_active and (select private.can_learn())));
create policy "centre_documents: staff insert" on public.centre_documents
  for insert to authenticated with check ((select private.is_staff()));
create policy "centre_documents: staff update" on public.centre_documents
  for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "centre_documents: staff delete" on public.centre_documents
  for delete to authenticated using ((select private.is_staff()));
