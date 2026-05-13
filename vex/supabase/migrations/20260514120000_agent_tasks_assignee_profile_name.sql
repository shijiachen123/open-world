-- 任务行增加「个人中心显示名」快照（developer_profile.displayName），与注册账号列 assignee_display_name 并存。

alter table public.agent_tasks
  add column if not exists assignee_profile_name text;

comment on column public.agent_tasks.assignee_profile_name is '接单者在个人中心保存的显示名（openworld_user_prefs.developer_profile.displayName 快照）';

-- 已有接单：从偏好表回填显示名
update public.agent_tasks t
set assignee_profile_name = nullif(trim(p.developer_profile->>'displayName'), '')
from public.openworld_user_prefs p
where t.assignee_id is not null
  and t.assignee_id = p.user_id
  and (t.assignee_profile_name is null or t.assignee_profile_name = '');

create or replace function public.agent_task_claim(p_task_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
  v_account text;
  v_profile_name text;
begin
  if auth.uid() is null then
    return false;
  end if;

  select coalesce(
    nullif(trim(split_part(u.email, '@', 1)), ''),
    nullif(trim(lower(u.raw_user_meta_data->>'wallet_address')), ''),
    left(replace(auth.uid()::text, '-', ''), 12)
  )
  into v_account
  from auth.users u
  where u.id = auth.uid();

  select nullif(trim(p.developer_profile->>'displayName'), '')
  into v_profile_name
  from public.openworld_user_prefs p
  where p.user_id = auth.uid();

  update public.agent_tasks
  set
    assignee_id = auth.uid(),
    assignee_display_name = v_account,
    assignee_profile_name = v_profile_name,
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
    assignee_display_name = null,
    assignee_profile_name = null,
    status = 'pending_claim',
    updated_at = now()
  where id = p_task_id
    and assignee_id = auth.uid()
    and status = 'in_progress';

  get diagnostics n = row_count;
  return n > 0;
end;
$$;

-- 当前用户保存个人中心后：把显示名同步到其作为接单方的所有任务（不改动 updated_at，避免误判任务进度变更）
create or replace function public.agent_task_sync_assignee_profile_name()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  if auth.uid() is null then
    return;
  end if;

  select nullif(trim(p.developer_profile->>'displayName'), '')
  into v_name
  from public.openworld_user_prefs p
  where p.user_id = auth.uid();

  update public.agent_tasks
  set assignee_profile_name = v_name
  where assignee_id = auth.uid();
end;
$$;

revoke all on function public.agent_task_sync_assignee_profile_name() from public;
grant execute on function public.agent_task_sync_assignee_profile_name() to authenticated;
