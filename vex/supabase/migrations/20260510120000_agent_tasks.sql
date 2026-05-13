-- 任务大厅正式任务（持久化，不走浏览器 localStorage）
-- 列表：anon + authenticated 可读；发布：authenticated 且 publisher_id = auth.uid()
-- 领取 / 放弃 / 提交验收 / PMF 结案：仅能通过下列 RPC（SECURITY DEFINER）更新，避免随意改他人任务

create table if not exists public.agent_tasks (
  id uuid primary key default gen_random_uuid(),
  publisher_id uuid not null references auth.users (id) on delete cascade,
  assignee_id uuid references auth.users (id) on delete set null,
  type text not null check (type in ('b2b_plugin', 'c2c_agent', 'hackathon')),
  title text not null,
  description text not null default '',
  acceptance_criteria text not null default '',
  deadline date not null,
  bounty_amount numeric(14, 2) not null default 0 check (bounty_amount >= 0),
  bounty_currency text not null default 'CNY',
  bounty_locked boolean not null default true,
  tags text[] not null default '{}',
  status text not null default 'pending_claim'
    check (status in ('pending_claim', 'in_progress', 'pending_review', 'completed', 'cancelled')),
  hackathon_sponsor text,
  hackathon_prize_pool numeric(14, 2),
  reuse_score smallint check (reuse_score is null or (reuse_score >= 0 and reuse_score <= 100)),
  beginner_score smallint check (beginner_score is null or (beginner_score >= 0 and beginner_score <= 100)),
  reference_attachments jsonb not null default '[]'::jsonb,
  recruit_days integer check (recruit_days is null or recruit_days > 0),
  dev_days integer check (dev_days is null or dev_days > 0),
  accept_days integer check (accept_days is null or accept_days > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists agent_tasks_created_at_idx
  on public.agent_tasks (created_at desc);

create index if not exists agent_tasks_publisher_idx
  on public.agent_tasks (publisher_id);

create index if not exists agent_tasks_assignee_idx
  on public.agent_tasks (assignee_id);

alter table public.agent_tasks enable row level security;

drop policy if exists "agent_tasks_select_anon" on public.agent_tasks;
drop policy if exists "agent_tasks_select_authenticated" on public.agent_tasks;
drop policy if exists "agent_tasks_insert_own" on public.agent_tasks;

create policy "agent_tasks_select_anon"
  on public.agent_tasks for select
  to anon
  using (true);

create policy "agent_tasks_select_authenticated"
  on public.agent_tasks for select
  to authenticated
  using (true);

create policy "agent_tasks_insert_own"
  on public.agent_tasks for insert
  to authenticated
  with check (publisher_id = auth.uid());

-- 禁止客户端直接 update / delete；一律走 RPC
revoke all on table public.agent_tasks from public;
grant select on table public.agent_tasks to anon;
grant select on table public.agent_tasks to authenticated;
grant insert on table public.agent_tasks to authenticated;

-- ---------- RPC ----------

create or replace function public.agent_task_claim(p_task_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  if auth.uid() is null then
    return false;
  end if;

  update public.agent_tasks
  set
    assignee_id = auth.uid(),
    status = 'in_progress',
    updated_at = now()
  where id = p_task_id
    and status = 'pending_claim'
    and assignee_id is null
    and publisher_id <> auth.uid();

  get diagnostics n = row_count;
  return n > 0;
end;
$$;

create or replace function public.agent_task_abandon(p_task_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  if auth.uid() is null then
    return false;
  end if;

  update public.agent_tasks
  set
    assignee_id = null,
    status = 'pending_claim',
    updated_at = now()
  where id = p_task_id
    and assignee_id = auth.uid()
    and status = 'in_progress';

  get diagnostics n = row_count;
  return n > 0;
end;
$$;

create or replace function public.agent_task_submit_for_review(p_task_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  if auth.uid() is null then
    return false;
  end if;

  update public.agent_tasks
  set
    status = 'pending_review',
    updated_at = now()
  where id = p_task_id
    and assignee_id = auth.uid()
    and status = 'in_progress';

  get diagnostics n = row_count;
  return n > 0;
end;
$$;

-- PMF 结案：仅允许发布方或接单方操作（演示环境无独立 validator JWT）
create or replace function public.agent_task_pmf_resolve(p_task_id uuid, p_new_status text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  if auth.uid() is null then
    return false;
  end if;

  if p_new_status not in ('completed', 'in_progress') then
    return false;
  end if;

  update public.agent_tasks
  set
    status = p_new_status,
    updated_at = now()
  where id = p_task_id
    and status = 'pending_review'
    and (publisher_id = auth.uid() or assignee_id = auth.uid());

  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke all on function public.agent_task_claim(uuid) from public;
revoke all on function public.agent_task_abandon(uuid) from public;
revoke all on function public.agent_task_submit_for_review(uuid) from public;
revoke all on function public.agent_task_pmf_resolve(uuid, text) from public;

grant execute on function public.agent_task_claim(uuid) to authenticated;
grant execute on function public.agent_task_abandon(uuid) to authenticated;
grant execute on function public.agent_task_submit_for_review(uuid) to authenticated;
grant execute on function public.agent_task_pmf_resolve(uuid, text) to authenticated;
