-- Agent 任务发布表单草稿（按用户隔离，RLS）
-- 在 Supabase Dashboard → SQL Editor 执行本文件，或使用 CLI `supabase db push`

create table if not exists public.agent_task_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists agent_task_drafts_user_updated_idx
  on public.agent_task_drafts (user_id, updated_at desc);

alter table public.agent_task_drafts enable row level security;

drop policy if exists "agent_task_drafts_select_own" on public.agent_task_drafts;
drop policy if exists "agent_task_drafts_insert_own" on public.agent_task_drafts;
drop policy if exists "agent_task_drafts_update_own" on public.agent_task_drafts;
drop policy if exists "agent_task_drafts_delete_own" on public.agent_task_drafts;

create policy "agent_task_drafts_select_own"
  on public.agent_task_drafts for select
  using (auth.uid() = user_id);

create policy "agent_task_drafts_insert_own"
  on public.agent_task_drafts for insert
  with check (auth.uid() = user_id);

create policy "agent_task_drafts_update_own"
  on public.agent_task_drafts for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "agent_task_drafts_delete_own"
  on public.agent_task_drafts for delete
  using (auth.uid() = user_id);

-- 登录用户（authenticated）经 RLS 读写自己的行；显式授权避免权限遗漏
grant select, insert, update, delete on table public.agent_task_drafts to authenticated;
