-- 方案提交：除附件外的验收信息（Agent / 源码仓库 / 项目链接、说明、测试账号等），供发单人在任务详情查看。

alter table public.agent_tasks
  add column if not exists solution_delivery_meta jsonb not null default '{}'::jsonb;

comment on column public.agent_tasks.solution_delivery_meta is
  '接单方提交验收时写入的 JSON：agent_http_url、source_repo_url、project_urls、supplement_core_fields、delivery_notes、online_doc_urls、online_doc_access_note、test_account、test_password 等。';

create or replace function public.agent_task_set_solution_delivery_meta(p_task_id uuid, p_meta jsonb)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
  agent_u text;
  repo_u text;
begin
  if auth.uid() is null then
    return false;
  end if;

  if p_meta is null or jsonb_typeof(p_meta) <> 'object' then
    return false;
  end if;

  agent_u := trim(coalesce(p_meta->>'agent_http_url', ''));
  repo_u := trim(coalesce(p_meta->>'source_repo_url', ''));

  if length(agent_u) < 12 or agent_u not like 'http%' then
    return false;
  end if;
  if length(repo_u) < 12 or repo_u not like 'http%' then
    return false;
  end if;

  if length(agent_u) > 2048 or length(repo_u) > 2048 then
    return false;
  end if;

  update public.agent_tasks
  set
    solution_delivery_meta = p_meta,
    updated_at = now()
  where id = p_task_id
    and assignee_id = auth.uid()
    and status = 'in_progress';

  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke all on function public.agent_task_set_solution_delivery_meta(uuid, jsonb) from public;
grant execute on function public.agent_task_set_solution_delivery_meta(uuid, jsonb) to authenticated;

comment on function public.agent_task_set_solution_delivery_meta(uuid, jsonb) is
  '开发中：接单者写入 solution_delivery_meta；要求 agent_http_url、source_repo_url 为 http(s) 开头且长度合法。';
