-- 记录进入「开发中」的实际时刻，用于阶段时间线：招募提前结束时，开发与验收从该时刻起算，而非「创建 + 满招募天」。

alter table public.agent_tasks
  add column if not exists in_progress_at timestamptz;

comment on column public.agent_tasks.in_progress_at is
  '任务进入开发中（单人领取或投标中标）的时刻；阶段展示用其截断招募、顺延开发/验收截止';

-- 单人领取：写入开发起点
create or replace function public.agent_task_claim(p_task_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
  v_account text;
  v_profile_name text;
begin
  if auth.uid() is null then
    return false;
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

  update public.agent_tasks
  set
    assignee_id = auth.uid(),
    assignee_display_name = v_account,
    assignee_profile_name = v_profile_name,
    status = 'in_progress',
    in_progress_at = now(),
    updated_at = now()
  where id = p_task_id
    and status = 'pending_claim'
    and assignee_id is null
    and publisher_id <> auth.uid();

  get diagnostics n = row_count;
  return n > 0;
end;
$$;

-- 放弃接单：清空开发起点，招募重新计时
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
    assignee_profile_name = null,
    status = 'pending_claim',
    in_progress_at = null,
    updated_at = now()
  where id = p_task_id
    and assignee_id = auth.uid()
    and status = 'in_progress';

  get diagnostics n = row_count;
  return n > 0;
end;
$$;

-- 投标中标：写入开发起点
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
    in_progress_at = now(),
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
