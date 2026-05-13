-- 任务发布「参考资料」私有存储桶（按用户首段路径隔离，RLS）
-- 路径约定：{auth.uid()}/{uuid}_{文件名}

insert into storage.buckets (id, name, public, file_size_limit)
values ('agent-task-references', 'agent-task-references', false, 52428800)
on conflict (id) do update
set file_size_limit = excluded.file_size_limit;

drop policy if exists "agent_task_refs_select_own" on storage.objects;
drop policy if exists "agent_task_refs_insert_own" on storage.objects;
drop policy if exists "agent_task_refs_update_own" on storage.objects;
drop policy if exists "agent_task_refs_delete_own" on storage.objects;

create policy "agent_task_refs_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'agent-task-references'
    and split_part(name, '/', 1) = auth.uid()::text
  );

create policy "agent_task_refs_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'agent-task-references'
    and split_part(name, '/', 1) = auth.uid()::text
  );

create policy "agent_task_refs_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'agent-task-references'
    and split_part(name, '/', 1) = auth.uid()::text
  );

create policy "agent_task_refs_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'agent-task-references'
    and split_part(name, '/', 1) = auth.uid()::text
  );
