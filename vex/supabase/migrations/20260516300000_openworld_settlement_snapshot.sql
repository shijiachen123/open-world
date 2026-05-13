-- 资金结算页：从 agent_tasks 聚合当前用户（接单方）的后端数据，供 RPC 返回 JSON；不依赖浏览器本地造数。

create or replace function public.openworld_settlement_snapshot()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_withdrawable numeric(16, 2);
  v_escrow numeric(16, 2);
  v_month numeric(16, 2);
  v_prev_month numeric(16, 2);
  v_ledger jsonb;
begin
  if v_uid is null then
    return jsonb_build_object(
      'withdrawable_yuan', 0,
      'escrow_yuan', 0,
      'month_income_yuan', 0,
      'prev_month_income_yuan', 0,
      'ledger', '[]'::jsonb
    );
  end if;

  select coalesce(sum(t.bounty_amount), 0)::numeric(16, 2)
  into v_withdrawable
  from public.agent_tasks t
  where t.assignee_id = v_uid
    and t.status = 'completed';

  select coalesce(sum(t.bounty_amount), 0)::numeric(16, 2)
  into v_escrow
  from public.agent_tasks t
  where t.assignee_id = v_uid
    and t.status in ('in_progress', 'pending_review', 'pending_settlement');

  select coalesce(sum(t.bounty_amount), 0)::numeric(16, 2)
  into v_month
  from public.agent_tasks t
  where t.assignee_id = v_uid
    and t.status = 'completed'
    and coalesce(t.settled_at, t.updated_at) >= date_trunc('month', now());

  select coalesce(sum(t.bounty_amount), 0)::numeric(16, 2)
  into v_prev_month
  from public.agent_tasks t
  where t.assignee_id = v_uid
    and t.status = 'completed'
    and coalesce(t.settled_at, t.updated_at) >= date_trunc('month', now()) - interval '1 month'
    and coalesce(t.settled_at, t.updated_at) < date_trunc('month', now());

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', x.id,
        'flowType', x.flow_type,
        'occurredAt', x.occurred_at,
        'natureTitle', x.nature_title,
        'natureSub', x.nature_sub,
        'taskId', x.task_id,
        'taskTitle', x.task_title,
        'status', x.row_status,
        'amountCents', x.amount_cents,
        'currency', x.currency
      )
    ),
    '[]'::jsonb
  )
  into v_ledger
  from (
    select
      t.id::text as id,
      'income'::text as flow_type,
      coalesce(t.settled_at, t.updated_at) as occurred_at,
      '验收入账'::text as nature_title,
      to_char(coalesce(t.settled_at, t.updated_at) at time zone 'Asia/Shanghai', 'YYYY-MM-DD HH24:MI') as nature_sub,
      t.id::text as task_id,
      t.title as task_title,
      'settled'::text as row_status,
      (round(t.bounty_amount * 100))::bigint as amount_cents,
      coalesce(nullif(trim(t.bounty_currency), ''), 'CNY') as currency
    from public.agent_tasks t
    where t.assignee_id = v_uid
      and t.status = 'completed'
    union all
    select
      t.id::text as id,
      'escrow'::text as flow_type,
      t.updated_at as occurred_at,
      '资金托管'::text as nature_title,
      to_char(t.updated_at at time zone 'Asia/Shanghai', 'YYYY-MM-DD HH24:MI') as nature_sub,
      t.id::text as task_id,
      t.title as task_title,
      'escrowing'::text as row_status,
      (round(t.bounty_amount * 100))::bigint as amount_cents,
      coalesce(nullif(trim(t.bounty_currency), ''), 'CNY') as currency
    from public.agent_tasks t
    where t.assignee_id = v_uid
      and t.status in ('in_progress', 'pending_review', 'pending_settlement')
  ) x;

  return jsonb_build_object(
    'withdrawable_yuan', v_withdrawable,
    'escrow_yuan', v_escrow,
    'month_income_yuan', v_month,
    'prev_month_income_yuan', v_prev_month,
    'ledger', v_ledger
  );
end;
$$;

comment on function public.openworld_settlement_snapshot() is
  '资金结算页快照：可提现=已完成任务赏金合计；托管中=开发/验收/待结算中任务赏金合计；流水由任务行展开（无独立提现表时无提现流水）。';

revoke all on function public.openworld_settlement_snapshot() from public;
grant execute on function public.openworld_settlement_snapshot() to authenticated;
