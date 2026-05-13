-- 开发 / 验收阶段：发单人、接单者可写进度与协作备注（任务详情展示）

create table if not exists public.agent_task_progress_events (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.agent_tasks (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  body text not null,
  link_url text,
  created_at timestamptz not null default now(),
  constraint agent_task_progress_events_body_trim check (char_length(trim(body)) > 0),
  constraint agent_task_progress_events_body_len check (char_length(body) <= 8000),
  constraint agent_task_progress_events_link_len check (
    link_url is null or (char_length(trim(link_url)) > 0 and char_length(link_url) <= 2048)
  )
);

comment on table public.agent_task_progress_events is
  '任务开发/验收阶段协作记录；仅任务发布方与接单方可读可写。';

create index if not exists agent_task_progress_events_task_created_idx
  on public.agent_task_progress_events (task_id, created_at desc);

alter table public.agent_task_progress_events enable row level security;

drop policy if exists "agent_task_progress_events_select_parties" on public.agent_task_progress_events;
create policy "agent_task_progress_events_select_parties"
  on public.agent_task_progress_events for select
  to authenticated
  using (
    exists (
      select 1
      from public.agent_tasks t
      where t.id = agent_task_progress_events.task_id
        and (t.publisher_id = auth.uid() or t.assignee_id = auth.uid())
    )
  );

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
        and t.status in ('in_progress', 'pending_review')
    )
  );

revoke all on table public.agent_task_progress_events from public;
grant select, insert on table public.agent_task_progress_events to authenticated;
