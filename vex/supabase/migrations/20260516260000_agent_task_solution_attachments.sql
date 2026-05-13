-- 接单方方案附件（如 .md / PDF）：存 Storage 路径并挂到任务行，供发单人验收时走 signed-url 校验下载。

alter table public.agent_tasks
  add column if not exists solution_attachments jsonb not null default '[]'::jsonb;

comment on column public.agent_tasks.solution_attachments is
  '方案提交附件 JSON 数组：[{"path":"uid/uuid_file.md","fileName":"接口说明.md"}]；path 须为当前接单用户在 agent-task-references 桶下的对象 key。';

create or replace function public.agent_task_set_solution_attachments(
  p_task_id uuid,
  p_attachments jsonb
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
  r record;
  p_path text;
  p_name text;
  uid_txt text;
begin
  if auth.uid() is null then
    return false;
  end if;

  uid_txt := auth.uid()::text;

  if p_attachments is null or jsonb_typeof(p_attachments) <> 'array' then
    return false;
  end if;

  if jsonb_array_length(p_attachments) > 10 then
    return false;
  end if;

  for r in
    select elem
    from jsonb_array_elements(p_attachments) as t(elem)
  loop
    p_path := r.elem->>'path';
    p_name := coalesce(r.elem->>'fileName', '');
    if p_path is null or length(trim(p_path)) < 3 then
      return false;
    end if;
    if position('..' in p_path) > 0 or left(p_path, 1) = '/' then
      return false;
    end if;
    if p_path not like (uid_txt || '/%') then
      return false;
    end if;
    if length(p_name) > 512 then
      return false;
    end if;
  end loop;

  update public.agent_tasks
  set
    solution_attachments = p_attachments,
    updated_at = now()
  where id = p_task_id
    and assignee_id = auth.uid()
    and status = 'in_progress';

  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke all on function public.agent_task_set_solution_attachments(uuid, jsonb) from public;
grant execute on function public.agent_task_set_solution_attachments(uuid, jsonb) to authenticated;

comment on function public.agent_task_set_solution_attachments(uuid, jsonb) is
  '开发中任务：接单者写入/覆盖 solution_attachments；每项 path 必须以 auth.uid()/ 开头。';
