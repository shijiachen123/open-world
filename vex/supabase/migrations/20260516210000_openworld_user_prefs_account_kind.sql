-- 账号类型：正式 / 测试（万能验证码注册写入 test）

alter table public.openworld_user_prefs
  add column if not exists account_kind text not null default 'normal'
    check (account_kind in ('normal', 'test'));

comment on column public.openworld_user_prefs.account_kind is
  'normal：常规注册；test：测试账号（注册时万能验证码 12344321 免邮箱验证）';
