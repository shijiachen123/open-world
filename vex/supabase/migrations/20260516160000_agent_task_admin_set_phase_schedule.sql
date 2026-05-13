-- 运营：管理员调整三阶段周期（招募/开发/验收天数）与可选的开发起点 in_progress_at。

create or replace function public.agent_task_admin_set_phase_schedule(
  p_task_id uuid,
  p_recruit_days integer,
  p_dev_days integer,
  p_accept_days integer,
  p_touch_in_progress_at boolean default false,
  p_in_progress_at timestamptz default null
)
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

  if p_recruit_days is null or p_recruit_days < 1 or p_recruit_days > 3660 then
    return jsonb_build_object('ok', false, 'error', 'invalid_recruit_days');
  end if;
  if p_dev_days is null or p_dev_days < 1 or p_dev_days > 3660 then
    return jsonb_build_object('ok', false, 'error', 'invalid_dev_days');
  end if;
  if p_accept_days is null or p_accept_days < 1 or p_accept_days > 3660 then
    return jsonb_build_object('ok', false, 'error', 'invalid_accept_days');
  end if;

  update public.agent_tasks
  set
    recruit_days = p_recruit_days,
    dev_days = p_dev_days,
    accept_days = p_accept_days,
    in_progress_at = case
      when p_touch_in_progress_at then p_in_progress_at
      else in_progress_at
    end,
    updated_at = now()
  where id = p_task_id;

  get diagnostics n = row_count;
  if n = 0 then
    return jsonb_build_object('ok', false, 'error', 'task_not_found');
  end if;

  return jsonb_build_object('ok', true, 'error', null);
end;
$$;

revoke all on function public.agent_task_admin_set_phase_schedule(uuid, integer, integer, integer, boolean, timestamptz) from public;
grant execute on function public.agent_task_admin_set_phase_schedule(uuid, integer, integer, integer, boolean, timestamptz) to authenticated;

comment on function public.agent_task_admin_set_phase_schedule(uuid, integer, integer, integer, boolean, timestamptz) is
  '平台管理员写入 recruit_days/dev_days/accept_days；p_touch_in_progress_at 为真时按 p_in_progress_at 覆盖或清空（传 null 即清空）。';
