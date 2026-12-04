-- Comments: reporting, hiding and pinning.
--
-- - A student reports someone else's comment, once. The third report hides it until staff look,
--   unless staff have looked at it before or pinned it.
-- - Staff hide a comment or show it again (either way its reports are settled), and pin a public
--   comment to the top of its video or test.
-- - A student can hide everything one person writes, and show them again.
-- Google Play asks every app where people post to offer reporting and blocking.
-- The tables are in 20261203000100_comments.sql; docs/architecture/comments.md has the behaviour.

-- A student reports someone else's comment. The third report hides it until staff look, unless
-- staff have looked at it before or pinned it.
create or replace function public.report_comment(p_comment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_comment public.comments;
  v_root public.comments;
begin
  if auth.uid() is null then
    perform private.fail('not_signed_in');
  end if;
  if not private.can_learn() then
    perform private.fail('mobile_required');
  end if;

  select c.* into v_comment from public.comments c where c.id = p_comment_id;
  select r.* into v_root
  from public.comments r
  where r.id = coalesce(v_comment.parent_id, v_comment.id);
  if v_comment.id is null
     or not private.can_comment_on(v_root.lesson_id, v_root.test_id)
     or not private.can_see_comment(v_root.user_id, v_root.is_private, v_root.is_hidden)
     or not private.can_see_comment(v_comment.user_id, false, v_comment.is_hidden) then
    perform private.fail('comment_not_found');
  end if;
  -- Not your own, not the centre's; staff hide a comment themselves instead.
  if private.is_staff()
     or v_comment.user_id = auth.uid()
     or exists (select 1 from public.staff s where s.user_id = v_comment.user_id) then
    perform private.fail('comment_action_not_allowed');
  end if;

  insert into public.comment_reports (comment_id, user_id)
  values (p_comment_id, auth.uid())
  on conflict (comment_id, user_id) do nothing;

  if v_comment.reviewed_at is null
     and not v_comment.is_pinned
     and (
       select count(*)
       from public.comment_reports r
       where r.comment_id = p_comment_id and r.resolved_at is null
     ) >= 3 then
    update public.comments set is_hidden = true where id = p_comment_id;
  end if;
end;
$$;

-- Staff hide a comment, or show it again. Either way they have looked at it: its reports are
-- settled, and later reports no longer hide it by themselves.
create or replace function public.set_comment_hidden(p_comment_id uuid, p_hidden boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_staff();
  update public.comments
  set is_hidden = coalesce(p_hidden, false),
      is_pinned = is_pinned and not coalesce(p_hidden, false),
      reviewed_at = now()
  where id = p_comment_id;
  if not found then
    perform private.fail('comment_not_found');
  end if;
  update public.comment_reports
  set resolved_at = now()
  where comment_id = p_comment_id and resolved_at is null;
end;
$$;

-- Staff pin a public comment to the top of its video or test, or unpin it.
create or replace function public.set_comment_pinned(p_comment_id uuid, p_pinned boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_comment public.comments;
begin
  perform private.require_staff();
  select c.* into v_comment from public.comments c where c.id = p_comment_id;
  if not found then
    perform private.fail('comment_not_found');
  end if;
  if coalesce(p_pinned, false)
     and (v_comment.parent_id is not null or v_comment.is_private or v_comment.is_hidden) then
    perform private.fail('comment_action_not_allowed');
  end if;
  update public.comments set is_pinned = coalesce(p_pinned, false) where id = p_comment_id;
end;
$$;

-- "Hide this person's comments": the caller stops seeing everything the author of p_comment_id
-- writes. Not for the centre's comments, and not for staff, who moderate for everyone.
create or replace function public.hide_comment_author(p_comment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_comment public.comments;
  v_root public.comments;
begin
  if auth.uid() is null then
    perform private.fail('not_signed_in');
  end if;
  select c.* into v_comment from public.comments c where c.id = p_comment_id;
  select r.* into v_root
  from public.comments r
  where r.id = coalesce(v_comment.parent_id, v_comment.id);
  if v_comment.id is null
     or not private.can_comment_on(v_root.lesson_id, v_root.test_id)
     or not private.can_see_comment(v_root.user_id, v_root.is_private, v_root.is_hidden)
     or not private.can_see_comment(v_comment.user_id, false, v_comment.is_hidden) then
    perform private.fail('comment_not_found');
  end if;
  if private.is_staff()
     or v_comment.user_id = auth.uid()
     or exists (select 1 from public.staff s where s.user_id = v_comment.user_id) then
    perform private.fail('comment_action_not_allowed');
  end if;
  insert into public.comment_blocks (user_id, blocked_user_id)
  values (auth.uid(), v_comment.user_id)
  on conflict (user_id, blocked_user_id) do nothing;
end;
$$;

-- The people whose comments the caller has hidden, newest first: a name, and the id to undo it.
create or replace function public.my_hidden_comment_authors()
returns table (id uuid, full_name text, hidden_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select b.id, coalesce(nullif(trim(p.full_name), ''), 'A student'), b.created_at
  from public.comment_blocks b
  left join public.profiles p on p.id = b.blocked_user_id
  where b.user_id = auth.uid()
  order by b.created_at desc;
$$;

create or replace function public.unhide_comment_author(p_block_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.comment_blocks where id = p_block_id and user_id = auth.uid();
$$;

revoke all on function public.report_comment(uuid) from public, anon;
revoke all on function public.set_comment_hidden(uuid, boolean) from public, anon;
revoke all on function public.set_comment_pinned(uuid, boolean) from public, anon;
revoke all on function public.hide_comment_author(uuid) from public, anon;
revoke all on function public.my_hidden_comment_authors() from public, anon;
revoke all on function public.unhide_comment_author(uuid) from public, anon;
grant execute on function public.report_comment(uuid) to authenticated;
grant execute on function public.set_comment_hidden(uuid, boolean) to authenticated;
grant execute on function public.set_comment_pinned(uuid, boolean) to authenticated;
grant execute on function public.hide_comment_author(uuid) to authenticated;
grant execute on function public.my_hidden_comment_authors() to authenticated;
grant execute on function public.unhide_comment_author(uuid) to authenticated;
