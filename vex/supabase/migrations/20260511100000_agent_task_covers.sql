-- 任务卡片封面图：公开可读 URL，便于大厅列表直接展示

alter table public.agent_tasks
  add column if not exists cover_image_url text;

comment on column public.agent_tasks.cover_image_url is 'Supabase Storage 公共桶外链，用于任务卡片顶部配图';

insert into storage.buckets (id, name, public, file_size_limit)
values ('agent-task-covers', 'agent-task-covers', true, 5242880)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit;

drop policy if exists "agent_task_covers_select_public" on storage.objects;
drop policy if exists "agent_task_covers_insert_own" on storage.objects;
drop policy if exists "agent_task_covers_delete_own" on storage.objects;

create policy "agent_task_covers_select_public"
  on storage.objects for select
  to public
  using (bucket_id = 'agent-task-covers');

create policy "agent_task_covers_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'agent-task-covers'
    and split_part(name, '/', 1) = auth.uid()::text
  );

create policy "agent_task_covers_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'agent-task-covers'
    and split_part(name, '/', 1) = auth.uid()::text
  );
