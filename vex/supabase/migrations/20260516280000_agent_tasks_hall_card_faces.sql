-- 任务大厅卡片：招标人头像 + 最早投标的前三名头像（无投标且无直接接单快照时不在此 RPC 返回 claimants）
-- 使用 SECURITY DEFINER 读取 agent_task_bids 与 openworld_user_prefs，避免 RLS 阻止非参与方读投标行。

create or replace function public.agent_tasks_hall_card_faces(p_task_ids uuid[])
returns table (
  task_id uuid,
  publisher_avatar_url text,
  claimant_avatar_urls text[]
)
language sql
stable
security definer
set search_path = public
as $$
  with task_ids as (
    select unnest(p_task_ids) as id
  ),
  tasks as (
    select t.id, t.publisher_id, t.assignee_id
    from public.agent_tasks t
    inner join task_ids ti on ti.id = t.id
  ),
  pub as (
    select
      t.id as task_id,
      nullif(trim(p.developer_profile->>'profileAvatarUrl'), '') as avatar_url
    from tasks t
    left join public.openworld_user_prefs p on p.user_id = t.publisher_id
  ),
  first_bid_per_bidder as (
    select distinct on (b.task_id, b.bidder_id)
      b.task_id,
      b.bidder_id,
      b.created_at as first_at
    from public.agent_task_bids b
    inner join tasks tt on tt.id = b.task_id
    order by b.task_id, b.bidder_id, b.created_at asc
  ),
  bid_ranked as (
    select
      f.task_id,
      f.bidder_id,
      f.first_at,
      row_number() over (partition by f.task_id order by f.first_at asc, f.bidder_id) as rn
    from first_bid_per_bidder f
  ),
  bid_urls as (
    select
      br.task_id,
      array_agg(
        coalesce(nullif(trim(pr.developer_profile->>'profileAvatarUrl'), ''), '')
        order by br.rn
      ) as urls
    from bid_ranked br
    left join public.openworld_user_prefs pr on pr.user_id = br.bidder_id
    where br.rn <= 3
    group by br.task_id
  ),
  no_bids as (
    select t.id as task_id
    from tasks t
    where not exists (select 1 from public.agent_task_bids b where b.task_id = t.id)
      and t.assignee_id is not null
  ),
  assignee_urls as (
    select
      nb.task_id,
      array[
        coalesce(nullif(trim(p.developer_profile->>'profileAvatarUrl'), ''), '')
      ]::text[] as urls
    from no_bids nb
    inner join tasks t on t.id = nb.task_id
    left join public.openworld_user_prefs p on p.user_id = t.assignee_id
  )
  select
    t.id,
    pub.avatar_url,
    coalesce(bu.urls, au.urls, array[]::text[])
  from tasks t
  inner join pub on pub.task_id = t.id
  left join bid_urls bu on bu.task_id = t.id
  left join assignee_urls au on au.task_id = t.id;
$$;

comment on function public.agent_tasks_hall_card_faces(uuid[]) is
  '任务大厅卡片用：招标人 profile 头像 URL + 最早三名投标者（或仅直接接单且无投标时一名接单者）头像 URL；无领取/投标时 claimant 为空数组。';

revoke all on function public.agent_tasks_hall_card_faces(uuid[]) from public;
grant execute on function public.agent_tasks_hall_card_faces(uuid[]) to anon;
grant execute on function public.agent_tasks_hall_card_faces(uuid[]) to authenticated;
