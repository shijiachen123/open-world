-- 允许发单人在计划招募期结束前「同意」中标；招募未满时的二次确认改由前端处理。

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
  v_base text;
  v_try int;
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

  if v_profile_name is null or length(trim(v_profile_name)) = 0 then
    for v_try in 1..64 loop
      v_profile_name := '开发者·' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
      exit when not exists (
        select 1
        from public.agent_task_bids b
        where b.task_id = v_task_id
          and b.id is distinct from p_bid_id
          and coalesce(nullif(trim(b.bidder_profile_name), ''), b.bidder_display_name, '')
                = v_profile_name
      );
    end loop;
  else
    v_base := trim(v_profile_name);
    v_profile_name := v_base;
    v_try := 0;
    while exists (
      select 1
      from public.agent_task_bids b
      where b.task_id = v_task_id
        and b.id is distinct from p_bid_id
        and coalesce(nullif(trim(b.bidder_profile_name), ''), b.bidder_display_name, '')
              is not distinct from v_profile_name
    ) and v_try < 63 loop
      v_try := v_try + 1;
      v_profile_name := v_base || '·' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));
    end loop;
  end if;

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
