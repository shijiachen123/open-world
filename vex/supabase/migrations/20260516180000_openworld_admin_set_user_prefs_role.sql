-- 控制台「用户管理」改他人角色：仅允许将 app_role 设为 admin 若对应 auth.users 邮箱为内置平台管理员邮箱。

create or replace function public.openworld_admin_set_user_prefs_role(
  p_target_user_id uuid,
  p_app_role text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
  admin_email constant text := 'admin@openworld.local';
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;

  if not public.openworld_user_is_platform_admin() then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;

  if p_app_role not in ('requester', 'developer', 'admin', 'validator') then
    return jsonb_build_object('ok', false, 'error', 'invalid_role');
  end if;

  if p_app_role = 'admin' then
    if not exists (
      select 1
      from auth.users u
      where u.id = p_target_user_id
        and lower(coalesce(u.email, '')) = lower(admin_email)
    ) then
      return jsonb_build_object('ok', false, 'error', 'only_platform_admin_email');
    end if;
  end if;

  update public.openworld_user_prefs
  set
    app_role = p_app_role,
    updated_at = now()
  where user_id = p_target_user_id;

  get diagnostics n = row_count;
  if n = 0 then
    return jsonb_build_object('ok', false, 'error', 'prefs_not_found');
  end if;

  return jsonb_build_object('ok', true, 'error', null);
end;
$$;

revoke all on function public.openworld_admin_set_user_prefs_role(uuid, text) from public;
grant execute on function public.openworld_admin_set_user_prefs_role(uuid, text) to authenticated;

comment on function public.openworld_admin_set_user_prefs_role(uuid, text) is
  '平台管理员修改他人 openworld_user_prefs.app_role；仅 admin@openworld.local 可被设为 admin。';
