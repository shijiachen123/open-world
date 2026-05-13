-- 大厅 RPC：无自定义头像时返回 builtin:0–9，与前端雪碧图及 developer_profile.registerAvatarStyleIndex 对齐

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
      case
        when nullif(trim(p.developer_profile->>'profileAvatarUrl'), '') is not null
          then nullif(trim(p.developer_profile->>'profileAvatarUrl'), '')
        else
          'builtin:' || (
            case
              when coalesce(nullif(trim(p.developer_profile->>'registerAvatarStyleIndex'), ''), '') ~ '^[0-9]+$'
                and (nullif(trim(p.developer_profile->>'registerAvatarStyleIndex'), ''))::integer between 0 and 9
              then (nullif(trim(p.developer_profile->>'registerAvatarStyleIndex'), ''))::integer
              else abs(hashtext(t.publisher_id::text)) % 10
            end
          )::text
      end as avatar_url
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
        case
          when nullif(trim(pr.developer_profile->>'profileAvatarUrl'), '') is not null
            then nullif(trim(pr.developer_profile->>'profileAvatarUrl'), '')
          else
            'builtin:' || (
              case
                when coalesce(nullif(trim(pr.developer_profile->>'registerAvatarStyleIndex'), ''), '') ~ '^[0-9]+$'
                  and (nullif(trim(pr.developer_profile->>'registerAvatarStyleIndex'), ''))::integer between 0 and 9
                then (nullif(trim(pr.developer_profile->>'registerAvatarStyleIndex'), ''))::integer
                else abs(hashtext(br.bidder_id::text)) % 10
              end
            )::text
        end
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
        case
          when nullif(trim(p.developer_profile->>'profileAvatarUrl'), '') is not null
            then nullif(trim(p.developer_profile->>'profileAvatarUrl'), '')
          else
            'builtin:' || (
              case
                when coalesce(nullif(trim(p.developer_profile->>'registerAvatarStyleIndex'), ''), '') ~ '^[0-9]+$'
                  and (nullif(trim(p.developer_profile->>'registerAvatarStyleIndex'), ''))::integer between 0 and 9
                then (nullif(trim(p.developer_profile->>'registerAvatarStyleIndex'), ''))::integer
                else abs(hashtext(t.assignee_id::text)) % 10
              end
            )::text
        end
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
  '任务大厅卡片：招标人头像 URL 或 builtin:i；领取方同理。builtin 与前端雪碧图 registerAvatarStyleIndex 一致。';

revoke all on function public.agent_tasks_hall_card_faces(uuid[]) from public;
grant execute on function public.agent_tasks_hall_card_faces(uuid[]) to anon;
grant execute on function public.agent_tasks_hall_card_faces(uuid[]) to authenticated;
