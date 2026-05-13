-- 任务大厅投标 / 接单「显示名」：未在个人中心设置时使用随机默认名；
-- 与同任务下已有投标的展示名（coalesce(profile, account)）去重；已设置但与同任务冲突时追加随机后缀。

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
  v_base text;
  v_try int;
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

  if v_profile_name is null or length(trim(v_profile_name)) = 0 then
    for v_try in 1..64 loop
      v_profile_name := '开发者·' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
      exit when not exists (
        select 1
        from public.agent_task_bids b
        where b.task_id = p_task_id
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
      where b.task_id = p_task_id
        and coalesce(nullif(trim(b.bidder_profile_name), ''), b.bidder_display_name, '')
              is not distinct from v_profile_name
    ) and v_try < 63 loop
      v_try := v_try + 1;
      v_profile_name := v_base || '·' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));
    end loop;
  end if;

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
  v_base text;
  v_try int;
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

  if v_profile_name is null or length(trim(v_profile_name)) = 0 then
    for v_try in 1..64 loop
      v_profile_name := '开发者·' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
      exit when not exists (
        select 1
        from public.agent_task_bids b
        where b.task_id = p_task_id
          and b.bidder_id is distinct from auth.uid()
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
      where b.task_id = p_task_id
        and b.bidder_id is distinct from auth.uid()
        and coalesce(nullif(trim(b.bidder_profile_name), ''), b.bidder_display_name, '')
              is not distinct from v_profile_name
    ) and v_try < 63 loop
      v_try := v_try + 1;
      v_profile_name := v_base || '·' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4));
    end loop;
  end if;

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
