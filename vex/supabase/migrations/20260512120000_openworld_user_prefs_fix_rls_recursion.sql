-- 修复已部署环境：管理员策略内直接 SELECT openworld_user_prefs 会导致 42P17「infinite recursion detected in policy」。
-- 已执行过旧版 20260512100000 的库跑本文件即可。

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

drop policy if exists "openworld_user_prefs_admin_select_all" on public.openworld_user_prefs;
drop policy if exists "openworld_user_prefs_admin_update_any" on public.openworld_user_prefs;

create policy "openworld_user_prefs_admin_select_all"
  on public.openworld_user_prefs for select
  to authenticated
  using (public.openworld_user_is_platform_admin());

create policy "openworld_user_prefs_admin_update_any"
  on public.openworld_user_prefs for update
  to authenticated
  using (public.openworld_user_is_platform_admin())
  with check (true);
