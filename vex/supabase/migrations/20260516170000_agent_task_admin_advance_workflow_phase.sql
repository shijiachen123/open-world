-- 运营：一键将任务流程状态推进到「下一阶段」（与招募/开发/验收业务阶段对齐）。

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
    next_status := 'completed';
    update public.agent_tasks
    set
      status = next_status,
      updated_at = now()
    where id = p_task_id;
  else
    return jsonb_build_object('ok', false, 'error', 'no_next_phase', 'new_status', null);
  end if;

  return jsonb_build_object('ok', true, 'error', null, 'new_status', next_status);
end;
$$;

revoke all on function public.agent_task_admin_advance_workflow_phase(uuid) from public;
grant execute on function public.agent_task_admin_advance_workflow_phase(uuid) to authenticated;

comment on function public.agent_task_admin_advance_workflow_phase(uuid) is
  '平台管理员一键推进：pending_claim→in_progress（并写入 in_progress_at）、in_progress→pending_review、pending_review→completed。';
