-- 若已执行过旧版 20260513100000（曾用 full_name/name 作展示名），用注册账号逻辑覆盖 RPC 并全量重算 assignee_display_name。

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

comment on column public.agent_tasks.assignee_display_name is '接单者注册账号标识（邮箱 @ 前段或 wallet_address；非资料展示昵称）';

update public.agent_tasks t
set assignee_display_name = coalesce(
  nullif(trim(split_part(u.email, '@', 1)), ''),
  nullif(trim(lower(u.raw_user_meta_data->>'wallet_address')), ''),
  left(replace(t.assignee_id::text, '-', ''), 12)
)
from auth.users u
where t.assignee_id is not null
  and t.assignee_id = u.id;
