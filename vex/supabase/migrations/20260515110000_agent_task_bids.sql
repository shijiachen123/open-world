-- 任务投标：招募期内开发者投递计划书 + Demo；发布方在详情中同意（中标）或拒绝。
--
-- 拆表理由(必填):
-- 1. 独立存在 YES  2. 一对多 YES  3. 可被引用 YES  4. 独立生命周期 YES
-- 5. 数据膨胀 YES  6. 独立权限 YES → 单独表 agent_task_bids

create table if not exists public.agent_task_bids (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.agent_tasks (id) on delete cascade,
  bidder_id uuid not null references auth.users (id) on delete cascade,
  proposal_path text not null,
  proposal_file_name text not null,
  demo_url text,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected')),
  bidder_display_name text,
  bidder_profile_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.agent_task_bids is '任务大厅投标记录；proposal_path 存 agent-task-references 桶，路径首段为 bidder_id。';

create unique index if not exists agent_task_bids_one_pending_per_bidder_idx
  on public.agent_task_bids (task_id, bidder_id)
  where (status = 'pending');

create index if not exists agent_task_bids_task_created_idx
  on public.agent_task_bids (task_id, created_at desc);

alter table public.agent_task_bids enable row level security;

drop policy if exists "agent_task_bids_select_parties" on public.agent_task_bids;
create policy "agent_task_bids_select_parties"
  on public.agent_task_bids for select
  to authenticated
  using (
    exists (
      select 1
      from public.agent_tasks t
      where t.id = agent_task_bids.task_id
        and (t.publisher_id = auth.uid() or agent_task_bids.bidder_id = auth.uid())
    )
  );

revoke all on table public.agent_task_bids from public;
grant select on table public.agent_task_bids to authenticated;

-- ---------- RPC ----------

create or replace function public.agent_task_bid_submit(
  p_task_id uuid,
  p_proposal_path text,
  p_proposal_file_name text,
  p_demo_url text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_prefix text;
  v_account text;
  v_profile_name text;
  v_demo text;
begin
  if auth.uid() is null then
    return null;
  end if;

  v_prefix := auth.uid()::text || '/';
  if p_proposal_path is null or length(p_proposal_path) < length(v_prefix)
     or left(p_proposal_path, length(v_prefix)) is distinct from v_prefix then
    return null;
  end if;

  if p_proposal_file_name is null or length(trim(p_proposal_file_name)) = 0 then
    return null;
  end if;

  v_demo := nullif(trim(p_demo_url), '');
  if v_demo is not null and length(v_demo) > 2048 then
    return null;
  end if;

  if not exists (
    select 1
    from public.agent_tasks t
    where t.id = p_task_id
      and t.status = 'pending_claim'
      and t.assignee_id is null
      and t.publisher_id is distinct from auth.uid()
  ) then
    return null;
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

  delete from public.agent_task_bids
  where task_id = p_task_id
    and bidder_id = auth.uid()
    and status = 'pending';

  insert into public.agent_task_bids (
    task_id,
    bidder_id,
    proposal_path,
    proposal_file_name,
    demo_url,
    status,
    bidder_display_name,
    bidder_profile_name
  )
  values (
    p_task_id,
    auth.uid(),
    p_proposal_path,
    trim(p_proposal_file_name),
    v_demo,
    'pending',
    v_account,
    v_profile_name
  )
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.agent_task_bid_accept(p_bid_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task_id uuid;
  v_bidder uuid;
  v_account text;
  v_profile_name text;
  n int;
begin
  if auth.uid() is null then
    return false;
  end if;

  select b.task_id, b.bidder_id
  into v_task_id, v_bidder
  from public.agent_task_bids b
  inner join public.agent_tasks t on t.id = b.task_id
  where b.id = p_bid_id
    and b.status = 'pending'
    and t.publisher_id = auth.uid()
    and t.status = 'pending_claim'
    and t.assignee_id is null;

  if v_task_id is null or v_bidder is null then
    return false;
  end if;

  select coalesce(
    nullif(trim(split_part(u.email, '@', 1)), ''),
    nullif(trim(lower(u.raw_user_meta_data->>'wallet_address')), ''),
    left(replace(v_bidder::text, '-', ''), 12)
  )
  into v_account
  from auth.users u
  where u.id = v_bidder;

  select nullif(trim(p.developer_profile->>'displayName'), '')
  into v_profile_name
  from public.openworld_user_prefs p
  where p.user_id = v_bidder;

  update public.agent_tasks
  set
    assignee_id = v_bidder,
    assignee_display_name = v_account,
    assignee_profile_name = v_profile_name,
    status = 'in_progress',
    updated_at = now()
  where id = v_task_id
    and status = 'pending_claim'
    and assignee_id is null;

  get diagnostics n = row_count;
  if n = 0 then
    return false;
  end if;

  update public.agent_task_bids
  set
    status = 'rejected',
    updated_at = now()
  where task_id = v_task_id
    and id <> p_bid_id
    and status = 'pending';

  update public.agent_task_bids
  set
    status = 'accepted',
    updated_at = now()
  where id = p_bid_id;

  return true;
end;
$$;

create or replace function public.agent_task_bid_reject(p_bid_id uuid)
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

  update public.agent_task_bids b
  set
    status = 'rejected',
    updated_at = now()
  from public.agent_tasks t
  where b.id = p_bid_id
    and b.task_id = t.id
    and t.publisher_id = auth.uid()
    and b.status = 'pending'
    and t.status = 'pending_claim';

  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke all on function public.agent_task_bid_submit(uuid, text, text, text) from public;
revoke all on function public.agent_task_bid_accept(uuid) from public;
revoke all on function public.agent_task_bid_reject(uuid) from public;

grant execute on function public.agent_task_bid_submit(uuid, text, text, text) to authenticated;
grant execute on function public.agent_task_bid_accept(uuid) to authenticated;
grant execute on function public.agent_task_bid_reject(uuid) to authenticated;

-- 发布方通过投标记录读取中标者上传的私有资料（路径首段为 bidder_id）
drop policy if exists "agent_task_refs_select_publisher_via_bid" on storage.objects;
create policy "agent_task_refs_select_publisher_via_bid"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'agent-task-references'
    and exists (
      select 1
      from public.agent_task_bids b
      inner join public.agent_tasks t on t.id = b.task_id
      where b.proposal_path = name
        and t.publisher_id = auth.uid()
    )
  );
