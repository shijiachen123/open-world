-- 登录用户的演示身份（角色）与人才档案 JSON；替换浏览器 localStorage。
-- 首名管理员需在 Dashboard SQL 执行：
--   update public.openworld_user_prefs set app_role = 'admin' where user_id = '<uuid>';

create table if not exists public.openworld_user_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  app_role text not null default 'developer'
    check (app_role in ('requester', 'developer', 'admin', 'validator')),
  developer_profile jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists openworld_user_prefs_updated_at_idx
  on public.openworld_user_prefs (updated_at desc);

comment on table public.openworld_user_prefs is 'OpenWorld 前端上下文：app_role + DeveloperProfile JSON';

alter table public.openworld_user_prefs enable row level security;

drop policy if exists "openworld_user_prefs_select_own" on public.openworld_user_prefs;
drop policy if exists "openworld_user_prefs_insert_own" on public.openworld_user_prefs;
drop policy if exists "openworld_user_prefs_update_own" on public.openworld_user_prefs;
drop policy if exists "openworld_user_prefs_admin_select_all" on public.openworld_user_prefs;
drop policy if exists "openworld_user_prefs_admin_update_any" on public.openworld_user_prefs;

create policy "openworld_user_prefs_select_own"
  on public.openworld_user_prefs for select
  to authenticated
  using (user_id = auth.uid());

create policy "openworld_user_prefs_insert_own"
  on public.openworld_user_prefs for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "openworld_user_prefs_update_own"
  on public.openworld_user_prefs for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 管理员判定必须放在 SECURITY DEFINER 函数里读表，否则策略内 SELECT 本表会触发 RLS 再次求值 → 42P17 无限递归
create or replace function public.openworld_user_is_platform_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(
    (
      select p.app_role = 'admin'
      from public.openworld_user_prefs p
      where p.user_id = auth.uid()
    ),
    false
  );
$$;

revoke all on function public.openworld_user_is_platform_admin() from public;
grant execute on function public.openworld_user_is_platform_admin() to authenticated;

-- 运营查看 / 改全员（当前用户在 prefs 中为 admin）
create policy "openworld_user_prefs_admin_select_all"
  on public.openworld_user_prefs for select
  to authenticated
  using (public.openworld_user_is_platform_admin());

create policy "openworld_user_prefs_admin_update_any"
  on public.openworld_user_prefs for update
  to authenticated
  using (public.openworld_user_is_platform_admin())
  with check (true);

create or replace function public.touch_openworld_user_prefs_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists openworld_user_prefs_set_updated_at on public.openworld_user_prefs;
create trigger openworld_user_prefs_set_updated_at
  before update on public.openworld_user_prefs
  for each row
  execute function public.touch_openworld_user_prefs_updated_at();

revoke all on table public.openworld_user_prefs from public;
grant select, insert, update on table public.openworld_user_prefs to authenticated;
