begin;

create extension if not exists pg_trgm;

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  full_name text not null,
  role text not null default 'member' check (role in ('admin', 'member')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[A-Z][A-Z0-9]{1,5}$'),
  name text not null check (char_length(name) between 2 and 80),
  description text not null default '' check (char_length(description) <= 500),
  owner_id uuid references public.profiles on delete set null,
  task_counter int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_drafts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  requested_by uuid references public.profiles on delete set null,
  input_title text not null,
  status text not null default 'pending_review'
    check (status in ('pending_review','accepted','edited','rejected','blocked','failed')),
  model_used text,
  fallback_used boolean not null default false,
  output jsonb,
  flags jsonb not null default '[]',
  latency_ms int,
  prompt_tokens int,
  completion_tokens int,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects on delete cascade,
  number int not null,
  title text not null check (char_length(title) between 3 and 200),
  description text not null default '' check (char_length(description) <= 4000),
  status text not null default 'todo' check (status in ('todo','in_progress','qa','released')),
  priority text not null default 'medium' check (priority in ('low','medium','high','critical')),
  priority_rank smallint generated always as
    (case priority when 'critical' then 4 when 'high' then 3 when 'medium' then 2 else 1 end) stored,
  reporter_id uuid references public.profiles on delete set null,
  assignee_id uuid references public.profiles on delete set null,
  due_date date,
  ai_generated boolean not null default false,
  ai_draft_id uuid references public.ai_drafts on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, number)
);

create table if not exists public.subtasks (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  is_done boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_owner_idx on public.projects(owner_id);
create index if not exists projects_created_idx on public.projects(created_at desc);
create index if not exists projects_name_idx on public.projects(name);
create index if not exists profiles_full_name_idx on public.profiles(full_name);
create index if not exists tasks_status_idx on public.tasks(project_id, status);
create index if not exists tasks_assignee_idx on public.tasks(assignee_id);
create index if not exists tasks_reporter_idx on public.tasks(reporter_id);
create index if not exists tasks_due_idx on public.tasks(due_date);
create index if not exists tasks_created_idx on public.tasks(project_id, created_at desc);
create index if not exists tasks_updated_idx on public.tasks(project_id, updated_at desc);
create index if not exists tasks_priority_idx on public.tasks(project_id, priority_rank desc, created_at desc);
create index if not exists tasks_priority_filter_idx on public.tasks(project_id, priority);
create unique index if not exists tasks_draft_idx on public.tasks(ai_draft_id) where ai_draft_id is not null;
create index if not exists subtasks_position_idx on public.subtasks(task_id, position);
create index if not exists ai_drafts_usage_idx on public.ai_drafts(requested_by, created_at desc);
create index if not exists ai_drafts_project_idx on public.ai_drafts(project_id);

-- Supabase installations may already have pg_trgm in the extensions schema.
do $$
declare extension_schema text;
begin
  select n.nspname into extension_schema from pg_extension e
    join pg_namespace n on n.oid = e.extnamespace where e.extname = 'pg_trgm';
  execute format('create index if not exists projects_name_trgm on public.projects using gin (name %I.gin_trgm_ops)', extension_schema);
  execute format('create index if not exists tasks_title_trgm on public.tasks using gin (title %I.gin_trgm_ops)', extension_schema);
end $$;

create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare table_name text;
begin
  foreach table_name in array array['profiles','projects','tasks','subtasks','ai_drafts'] loop
    execute format('drop trigger if exists set_updated_at on public.%I', table_name);
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', table_name);
  end loop;
end $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, email, full_name, role)
  values (new.id, coalesce(new.email, ''), coalesce(nullif(new.raw_user_meta_data->>'full_name',''),
          split_part(new.email, '@', 1), 'User'), 'member')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists ticketflow_auth_user on auth.users;
create trigger ticketflow_auth_user after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles(id, email, full_name)
select id, coalesce(email, ''), coalesce(nullif(raw_user_meta_data->>'full_name',''),
       split_part(email,'@',1), 'User')
from auth.users on conflict (id) do nothing;

create or replace function public.assign_task_number() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.projects set task_counter = task_counter + 1
  where id = new.project_id returning task_counter into new.number;
  return new;
end $$;

drop trigger if exists tasks_assign_number on public.tasks;
create trigger tasks_assign_number before insert on public.tasks
  for each row execute function public.assign_task_number();

create or replace function public.number_subtask() returns trigger
language plpgsql security definer set search_path = '' as $$
declare existing int;
begin
  perform 1 from public.tasks where id = new.task_id for update;
  select count(*), greatest(coalesce(max(position), 0), 0) + 1
    into existing, new.position from public.subtasks where task_id = new.task_id;
  if existing >= 50 then
    raise exception 'subtask_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists subtasks_assign_position on public.subtasks;
create trigger subtasks_assign_position before insert on public.subtasks
  for each row execute function public.number_subtask();

create or replace view public.v_project_summary as
select p.*, o.full_name as owner_name, count(t.id) as total_count,
  count(t.id) filter (where t.status = 'todo') as todo_count,
  count(t.id) filter (where t.status = 'in_progress') as in_progress_count,
  count(t.id) filter (where t.status = 'qa') as qa_count,
  count(t.id) filter (where t.status = 'released') as released_count
from public.projects p
left join public.profiles o on o.id = p.owner_id
left join public.tasks t on t.project_id = p.id
group by p.id, o.id;

revoke all on public.v_project_summary from public, anon, authenticated;
grant select on public.v_project_summary to service_role;

-- Reserve the quota and audit row together. A failed or interrupted request still counts.
create or replace function public.reserve_ai_draft(
  p_user uuid, p_project uuid, p_limit_minute int, p_limit_day int
) returns jsonb language plpgsql set search_path = '' as $$
declare
  checked_at timestamptz;
  minute_start timestamptz;
  day_start timestamptz;
  minute_retry numeric;
  day_retry numeric;
  draft_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 71259));
  checked_at := clock_timestamp();
  minute_start := checked_at - interval '60 seconds';
  day_start := checked_at - interval '24 hours';
  select extract(epoch from created_at - minute_start) into minute_retry
    from public.ai_drafts where requested_by = p_user and created_at > minute_start
    order by created_at desc offset (p_limit_minute - 1) limit 1;
  select extract(epoch from created_at - day_start) into day_retry
    from public.ai_drafts where requested_by = p_user and created_at > day_start
    order by created_at desc offset (p_limit_day - 1) limit 1;
  if minute_retry is not null or day_retry is not null then
    return jsonb_build_object('retry_after', greatest(1, ceil(minute_retry), ceil(day_retry)));
  end if;

  insert into public.ai_drafts (project_id, requested_by, input_title, status, created_at)
    values (p_project, p_user, '[Pending input validation]', 'failed', checked_at)
    returning id into draft_id;
  return jsonb_build_object('id', draft_id);
end $$;

-- Insert task, subtasks and its audit transition in one transaction.
create or replace function public.create_ticket(
  p_project uuid, p_reporter uuid, p_data jsonb
) returns uuid language plpgsql set search_path = '' as $$
declare
  draft public.ai_drafts%rowtype;
  draft_id uuid := (p_data->>'ai_draft_id')::uuid;
  task_id uuid;
  reviewed_status text;
  requested_subtasks jsonb := coalesce(p_data->'subtasks', '[]'::jsonb);
begin
  if draft_id is not null then
    select * into draft from public.ai_drafts where id = draft_id for update;
    if not found or draft.requested_by is distinct from p_reporter
       or draft.project_id is distinct from p_project then
      raise exception 'invalid_draft_owner' using errcode = 'P0001';
    end if;
    if draft.status not in ('pending_review','accepted','edited') or draft.output is null
       or coalesce((draft.output->>'needs_clarification')::boolean, false)
       or (draft.status = 'pending_review' and coalesce((draft.output->>'strict_review')::boolean, false))
       or exists (select 1 from public.tasks t where t.ai_draft_id = draft_id) then
      raise exception 'invalid_draft_state' using errcode = 'P0001';
    end if;

    reviewed_status := case when draft.status = 'edited'
      or draft.output->>'description' is distinct from p_data->>'description'
      or draft.output->>'suggested_priority' is distinct from p_data->>'priority'
      or draft.output->'subtasks' is distinct from requested_subtasks
      then 'edited' else 'accepted' end;
    update public.ai_drafts set status = reviewed_status, reviewed_at = now() where id = draft_id;
  end if;

  insert into public.tasks(project_id, reporter_id, assignee_id, title, description, status,
                           priority, due_date, ai_generated, ai_draft_id)
  values (p_project, p_reporter, (p_data->>'assignee_id')::uuid, p_data->>'title',
          p_data->>'description', p_data->>'status', p_data->>'priority',
          (p_data->>'due_date')::date, draft_id is not null, draft_id)
  returning id into task_id;

  insert into public.subtasks(task_id, title)
  select task_id, entries.title from jsonb_array_elements_text(requested_subtasks)
    with ordinality as entries(title, ordinal) order by ordinal;
  return task_id;
end $$;

revoke all on function public.reserve_ai_draft(uuid,uuid,int,int) from public, anon, authenticated;
revoke all on function public.create_ticket(uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.reserve_ai_draft(uuid,uuid,int,int) to service_role;
grant execute on function public.create_ticket(uuid,uuid,jsonb) to service_role;

-- Enable immediately so an interrupted setup never exposes tables before policies are installed.
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.subtasks enable row level security;
alter table public.ai_drafts enable row level security;

commit;

-- Promote an existing user: update public.profiles set role='admin' where email='<EMAIL>';

-- Verification queries
select tablename, rowsecurity from pg_tables
where schemaname = 'public' and tablename in ('profiles','projects','tasks','subtasks','ai_drafts')
order by tablename;
select count(*) as profile_count, count(*) filter (where role = 'admin') as admin_count
from public.profiles;
