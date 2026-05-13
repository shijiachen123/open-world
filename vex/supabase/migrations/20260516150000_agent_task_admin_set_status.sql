-- 运营控制台：平台管理员（openworld_user_prefs.app_role = admin）可强制调整任务状态与关联字段。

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

  if p_status not in ('pending_claim', 'in_progress', 'pending_review', 'completed', 'cancelled') then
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
    assignee_profile_name = case when p_status = 'pending_claim' then null else assignee_profile_name end
  where id = p_task_id;

  get diagnostics n = row_count;
  if n = 0 then
    return jsonb_build_object('ok', false, 'error', 'task_not_found');
  end if;

  return jsonb_build_object('ok', true, 'error', null);
end;
$$;

revoke all on function public.agent_task_admin_set_status(uuid, text) from public;
grant execute on function public.agent_task_admin_set_status(uuid, text) to authenticated;

comment on function public.agent_task_admin_set_status(uuid, text) is
  '平台管理员调整 agent_tasks.status；若改为 pending_claim 则清空接单者与 in_progress_at。';
