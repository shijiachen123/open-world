-- 招募期未满时禁止「同意」中标（与前端 isRecruitPlannedPeriodEnded 一致：created_at + recruit_days）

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

  if exists (
    select 1
    from public.agent_tasks t
    where t.id = v_task_id
      and coalesce(t.recruit_days, 0) > 0
      and now() < t.created_at + (t.recruit_days * interval '1 day')
  ) then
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
