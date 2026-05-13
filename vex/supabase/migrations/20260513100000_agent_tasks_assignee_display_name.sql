-- 接单时在任务行写入「注册账号」标识（邮箱 @ 前段 / 钱包等），不用资料里的展示昵称。

alter table public.agent_tasks
  add column if not exists assignee_display_name text;

comment on column public.agent_tasks.assignee_display_name is '接单者注册账号标识（领取时从 auth.users 邮箱本地段或 wallet_address 等写入，非展示昵称）';

-- 已有接单记录：按注册账号回填（不读 full_name / name / nickname）
update public.agent_tasks t
set assignee_display_name = coalesce(
  nullif(trim(split_part(u.email, '@', 1)), ''),
  nullif(trim(lower(u.raw_user_meta_data->>'wallet_address')), ''),
  left(replace(t.assignee_id::text, '-', ''), 12)
)
from auth.users u
where t.assignee_id is not null
  and t.assignee_id = u.id
  and (t.assignee_display_name is null or t.assignee_display_name = '');

create or replace function public.agent_task_claim(p_task_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
  v_label text;
begin
  if auth.uid() is null then
    return false;
  end if;

  select coalesce(
    nullif(trim(split_part(u.email, '@', 1)), ''),
    nullif(trim(lower(u.raw_user_meta_data->>'wallet_address')), ''),
    left(replace(auth.uid()::text, '-', ''), 12)
  )
  into v_label
  from auth.users u
  where u.id = auth.uid();

  update public.agent_tasks
  set
    assignee_id = auth.uid(),
    assignee_display_name = v_label,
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
    status = 'pending_claim',
    updated_at = now()
  where id = p_task_id
    and assignee_id = auth.uid()
    and status = 'in_progress';

  get diagnostics n = row_count;
  return n > 0;
end;
$$;
