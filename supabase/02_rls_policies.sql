begin;

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.subtasks enable row level security;
alter table public.ai_drafts enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

revoke all on public.profiles, public.projects, public.tasks, public.subtasks, public.ai_drafts from anon, authenticated;
grant select on public.profiles, public.projects, public.tasks, public.subtasks, public.ai_drafts to authenticated;
grant all on public.profiles, public.projects, public.tasks, public.subtasks, public.ai_drafts to service_role;

-- Clients can edit the supported fields, with ownership, numbering and audit fields protected.
grant insert (key, name, description, owner_id), update (name, description), delete
  on public.projects to authenticated;
grant insert (project_id, title, description, status, priority, reporter_id, assignee_id, due_date),
  update (title, description, status, priority, assignee_id, due_date), delete
  on public.tasks to authenticated;
grant insert (task_id, title, is_done), update (title, is_done), delete
  on public.subtasks to authenticated;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (true);

drop policy if exists projects_read on public.projects;
create policy projects_read on public.projects for select to authenticated using (true);
drop policy if exists projects_add on public.projects;
create policy projects_add on public.projects for insert to authenticated with check (owner_id = (select auth.uid()));
drop policy if exists projects_edit on public.projects;
create policy projects_edit on public.projects for update to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists projects_remove on public.projects;
create policy projects_remove on public.projects for delete to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists tasks_read on public.tasks;
create policy tasks_read on public.tasks for select to authenticated using (true);
drop policy if exists tasks_add on public.tasks;
create policy tasks_add on public.tasks for insert to authenticated with check (reporter_id = (select auth.uid()));
drop policy if exists tasks_edit on public.tasks;
create policy tasks_edit on public.tasks for update to authenticated
  using (reporter_id = (select auth.uid()) or assignee_id = (select auth.uid()) or
    (select public.is_admin()) or exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid())))
  with check (true); -- Column grants preserve ownership while allowing an assignee to reassign.
drop policy if exists tasks_remove on public.tasks;
create policy tasks_remove on public.tasks for delete to authenticated
  using (reporter_id = (select auth.uid()) or (select public.is_admin()) or
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = (select auth.uid())));

create or replace function public.can_write_subtasks(parent_id uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.tasks t join public.projects p on p.id = t.project_id
    where t.id = parent_id and ((select auth.uid()) in (t.reporter_id, t.assignee_id, p.owner_id)
                                 or (select public.is_admin()))
  );
$$;
revoke all on function public.can_write_subtasks(uuid) from public, anon;
grant execute on function public.can_write_subtasks(uuid) to authenticated;

drop policy if exists subtasks_read on public.subtasks;
create policy subtasks_read on public.subtasks for select to authenticated using
  (exists (select 1 from public.tasks t where t.id = task_id));
drop policy if exists subtasks_add on public.subtasks;
create policy subtasks_add on public.subtasks for insert to authenticated
  with check (public.can_write_subtasks(task_id));
drop policy if exists subtasks_edit on public.subtasks;
create policy subtasks_edit on public.subtasks for update to authenticated
  using (public.can_write_subtasks(task_id));
drop policy if exists subtasks_remove on public.subtasks;
create policy subtasks_remove on public.subtasks for delete to authenticated
  using (public.can_write_subtasks(task_id));

drop policy if exists drafts_read on public.ai_drafts;
create policy drafts_read on public.ai_drafts for select to authenticated
  using (requested_by = (select auth.uid()) or (select public.is_admin()));

commit;

-- Verification queries
select tablename, rowsecurity from pg_tables
where schemaname = 'public' and tablename in ('profiles','projects','tasks','subtasks','ai_drafts')
order by tablename;
select tablename, policyname, cmd from pg_policies
where schemaname = 'public' and tablename in ('profiles','projects','tasks','subtasks','ai_drafts')
order by tablename, policyname;
