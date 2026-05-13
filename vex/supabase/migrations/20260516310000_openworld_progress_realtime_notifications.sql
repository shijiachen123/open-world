-- 过程留言：对方站内通知 + Realtime 广播（agent_task_progress_events / openworld_user_notifications）

-- 1) 收件箱：仅服务端触发器写入；用户可读、可更新 read_at
create table if not exists public.openworld_user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null default 'task_progress_comment',
  task_id uuid not null references public.agent_tasks (id) on delete cascade,
  progress_event_id uuid references public.agent_task_progress_events (id) on delete set null,
  title text not null,
  body_preview text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

comment on table public.openworld_user_notifications is
  '站内通知（如对方过程留言）；由触发器写入，用户仅 select/update 已读。';

create index if not exists openworld_user_notifications_user_created_idx
  on public.openworld_user_notifications (user_id, created_at desc);

alter table public.openworld_user_notifications enable row level security;

drop policy if exists "openworld_user_notifications_select_own" on public.openworld_user_notifications;
create policy "openworld_user_notifications_select_own"
  on public.openworld_user_notifications for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "openworld_user_notifications_update_own" on public.openworld_user_notifications;
create policy "openworld_user_notifications_update_own"
  on public.openworld_user_notifications for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

revoke all on table public.openworld_user_notifications from public;
grant select, update on table public.openworld_user_notifications to authenticated;

-- 2) 新留言 → 通知另一方（SECURITY DEFINER，绕过 RLS 写入收件人）
create or replace function public.openworld_notify_on_progress_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pub uuid;
  v_asn uuid;
  v_recip uuid;
  v_title text;
begin
  select t.publisher_id, t.assignee_id
  into v_pub, v_asn
  from public.agent_tasks t
  where t.id = new.task_id;

  if v_pub is null then
    return new;
  end if;

  if new.author_id = v_pub then
    v_recip := v_asn;
    v_title := '发单人发来过程留言';
  elsif v_asn is not null and new.author_id = v_asn then
    v_recip := v_pub;
    v_title := '接单方发来过程留言';
  else
    return new;
  end if;

  if v_recip is null then
    return new;
  end if;

  insert into public.openworld_user_notifications (
    user_id,
    kind,
    task_id,
    progress_event_id,
    title,
    body_preview
  )
  values (
    v_recip,
    'task_progress_comment',
    new.task_id,
    new.id,
    v_title,
    left(trim(new.body), 240)
  );

  return new;
end;
$$;

comment on function public.openworld_notify_on_progress_event() is
  '在 agent_task_progress_events 插入后为对方写入 openworld_user_notifications。';

revoke all on function public.openworld_notify_on_progress_event() from public;

drop trigger if exists openworld_notify_on_progress_event_trg on public.agent_task_progress_events;
create trigger openworld_notify_on_progress_event_trg
  after insert on public.agent_task_progress_events
  for each row
  execute function public.openworld_notify_on_progress_event();

-- 3) Supabase Realtime（未加入 publication 时才 add）
do $pub$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'agent_task_progress_events'
  ) then
    alter publication supabase_realtime add table public.agent_task_progress_events;
  end if;
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'openworld_user_notifications'
  ) then
    alter publication supabase_realtime add table public.openworld_user_notifications;
  end if;
end
$pub$;
