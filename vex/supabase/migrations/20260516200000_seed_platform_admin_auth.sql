-- 内置平台管理员（SQL 直插 Auth，免跑 Node 脚本）
-- 登录邮箱：admin@openworld.local   密码：admin123
-- 说明：仅邮箱登录需 auth.identities；仅改 users 表常导致「邮箱或密码不正确」。
-- 在 Supabase Dashboard → SQL Editor 执行（与本地 supabase db push 等效）。

create extension if not exists pgcrypto;

do $$
declare
  v_uid uuid := 'f1e2d3c4-b5a6-4789-a012-9abcdef01234'::uuid;
  v_email constant text := 'admin@openworld.local';
  v_pw constant text := 'admin123';
begin
  if exists (select 1 from auth.users u where lower(u.email) = lower(v_email)) then
    update auth.users u
    set
      encrypted_password = crypt(v_pw, gen_salt('bf')),
      email_confirmed_at = coalesce(u.email_confirmed_at, now()),
      updated_at = now(),
      confirmation_token = '',
      recovery_token = '',
      raw_app_meta_data = coalesce(
        u.raw_app_meta_data,
        '{"provider":"email","providers":["email"]}'::jsonb
      )
    where lower(u.email) = lower(v_email)
    returning u.id into v_uid;
  else
    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      invited_at,
      confirmation_token,
      confirmation_sent_at,
      recovery_token,
      recovery_sent_at,
      email_change_token_new,
      email_change,
      email_change_sent_at,
      last_sign_in_at,
      raw_app_meta_data,
      raw_user_meta_data,
      is_super_admin,
      created_at,
      updated_at,
      phone,
      phone_confirmed_at,
      phone_change,
      phone_change_token,
      phone_change_sent_at,
      email_change_token_current,
      email_change_confirm_status,
      banned_until,
      reauthentication_token,
      reauthentication_sent_at,
      is_sso_user
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_uid,
      'authenticated',
      'authenticated',
      v_email,
      crypt(v_pw, gen_salt('bf')),
      now(),
      null,
      '',
      null,
      '',
      null,
      '',
      '',
      null,
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Platform Admin"}'::jsonb,
      null,
      now(),
      now(),
      null,
      null,
      '',
      '',
      null,
      '',
      0,
      null,
      '',
      null,
      false
    );
  end if;

  select u.id into v_uid from auth.users u where lower(u.email) = lower(v_email) limit 1;

  if v_uid is null then
    raise exception 'seed_platform_admin: auth.users 中未找到 %', v_email;
  end if;

  insert into auth.identities (
    id,
    user_id,
    identity_data,
    provider,
    provider_id,
    last_sign_in_at,
    created_at,
    updated_at
  )
  select
    gen_random_uuid(),
    v_uid,
    jsonb_build_object(
      'sub',
      v_uid::text,
      'email',
      v_email,
      'email_verified',
      true,
      'phone_verified',
      false,
      'provider',
      'email'
    ),
    'email',
    v_email,
    now(),
    now(),
    now()
  where not exists (
    select 1 from auth.identities i where i.user_id = v_uid and i.provider = 'email'
  );

  insert into public.openworld_user_prefs (user_id, app_role, developer_profile, updated_at)
  values (v_uid, 'admin', '{}'::jsonb, now())
  on conflict (user_id) do update set
    app_role = 'admin',
    updated_at = now();

  update public.openworld_user_prefs p
  set
    app_role = 'developer',
    updated_at = now()
  where p.app_role = 'admin'
    and p.user_id <> v_uid;
end $$;
