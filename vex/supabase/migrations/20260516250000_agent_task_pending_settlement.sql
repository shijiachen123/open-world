-- 验收通过后进入「待结算」，发单人确认打款后再「已完成」；与业务状态机：开发 → 验收 → 结算 → 结案 对齐。

alter table public.agent_tasks
  add column if not exists settled_at timestamptz;

comment on column public.agent_tasks.settled_at is
  '赏金结算完成、状态进入 completed 时写入（发单人确认打款或后续对接支付网关）。';

alter table public.agent_tasks drop constraint if exists agent_tasks_status_check;

alter table public.agent_tasks
  add constraint agent_tasks_status_check
  check (
    status in (
      'pending_claim',
      'in_progress',
      'pending_review',
      'pending_settlement',
      'completed',
      'cancelled'
    )
  );

-- 待验收：通过 → 待结算；不通过 → 开发中（原逻辑，第二参数改为 pending_settlement | in_progress）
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

  if p_new_status not in ('pending_settlement', 'in_progress') then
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

comment on function public.agent_task_pmf_resolve(uuid, text) is
  '待验收结案：publisher/assignee 将 pending_review 置为 pending_settlement（验收通过）或 in_progress（退回开发）。';

-- 待结算 → 已完成（发单人或平台管理员确认打款/结算完成）
create or replace function public.agent_task_settlement_complete(p_task_id uuid)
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
    status = 'completed',
    settled_at = coalesce(settled_at, now()),
    updated_at = now()
  where id = p_task_id
    and status = 'pending_settlement'
    and (
      publisher_id = auth.uid()
      or public.openworld_user_is_platform_admin()
    );

  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke all on function public.agent_task_settlement_complete(uuid) from public;
grant execute on function public.agent_task_settlement_complete(uuid) to authenticated;

comment on function public.agent_task_settlement_complete(uuid) is
  '待结算 → 已完成：发单人或平台管理员确认赏金已打给开发者后调用，写入 settled_at。';

-- 运营：推进链增加「待结算」一步
create or replace function public.agent_task_admin_advance_workflow_phase(p_task_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  cur text;
  next_status text;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated', 'new_status', null);
  end if;

  if not public.openworld_user_is_platform_admin() then
    return jsonb_build_object('ok', false, 'error', 'forbidden', 'new_status', null);
  end if;

  select status into cur
  from public.agent_tasks
  where id = p_task_id;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'task_not_found', 'new_status', null);
  end if;

  if cur = 'pending_claim' then
    next_status := 'in_progress';
    update public.agent_tasks
    set
      status = next_status,
      in_progress_at = coalesce(in_progress_at, now()),
      updated_at = now()
    where id = p_task_id;
  elsif cur = 'in_progress' then
    next_status := 'pending_review';
    update public.agent_tasks
    set
      status = next_status,
      updated_at = now()
    where id = p_task_id;
  elsif cur = 'pending_review' then
    next_status := 'pending_settlement';
    update public.agent_tasks
    set
      status = next_status,
      updated_at = now()
    where id = p_task_id;
  elsif cur = 'pending_settlement' then
    next_status := 'completed';
    update public.agent_tasks
    set
      status = next_status,
      settled_at = coalesce(settled_at, now()),
      updated_at = now()
    where id = p_task_id;
  else
    return jsonb_build_object('ok', false, 'error', 'no_next_phase', 'new_status', null);
  end if;

  return jsonb_build_object('ok', true, 'error', null, 'new_status', next_status);
end;
$$;

comment on function public.agent_task_admin_advance_workflow_phase(uuid) is
  '平台管理员一键推进：pending_claim→in_progress、in_progress→pending_review、pending_review→pending_settlement、pending_settlement→completed。';

-- 控制台允许管理员直接切到待结算
create or replace function public.agent_task_admin_set_status(p_task_id uuid, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;

  if not public.openworld_user_is_platform_admin() then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  if p_status not in (
    'pending_claim',
    'in_progress',
    'pending_review',
    'pending_settlement',
    'completed',
    'cancelled'
  ) then
    return jsonb_build_object('ok', false, 'error', 'invalid_status');
  end if;

  update public.agent_tasks
  set
    status = p_status,
    updated_at = now(),
    in_progress_at = case
      when p_status = 'pending_claim' then null
      when p_status = 'in_progress' then coalesce(in_progress_at, now())
      else in_progress_at
    end,
    assignee_id = case when p_status = 'pending_claim' then null else assignee_id end,
    assignee_display_name = case when p_status = 'pending_claim' then null else assignee_display_name end,
    assignee_profile_name = case when p_status = 'pending_claim' then null else assignee_profile_name end,
    settled_at = case
      when p_status = 'completed' then coalesce(settled_at, now())
      else settled_at
    end
  where id = p_task_id;

  get diagnostics n = row_count;
  if n = 0 then
    return jsonb_build_object('ok', false, 'error', 'task_not_found');
  end if;

  return jsonb_build_object('ok', true, 'error', null);
end;
$$;

-- 协作记录在待结算阶段仍可写
drop policy if exists "agent_task_progress_events_insert_party" on public.agent_task_progress_events;

create policy "agent_task_progress_events_insert_party"
  on public.agent_task_progress_events for insert
  to authenticated
  with check (
    author_id = auth.uid()
    and exists (
      select 1
      from public.agent_tasks t
      where t.id = task_id
        and (t.publisher_id = auth.uid() or t.assignee_id = auth.uid())
        and t.status in ('in_progress', 'pending_review', 'pending_settlement')
    )
  );
