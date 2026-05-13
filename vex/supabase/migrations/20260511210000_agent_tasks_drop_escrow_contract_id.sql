-- 移除未使用的托管单号字段

alter table public.agent_tasks drop column if exists escrow_contract_id;
