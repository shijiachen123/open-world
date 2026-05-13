/**
 * 与 `scripts/seed-platform-admin.mjs`、Supabase RPC `openworld_admin_set_user_prefs_role` 使用同一邮箱。
 * 登录时在「邮箱」栏填写该地址（不是裸字符串 `admin`）；密码见 README / 种子脚本。
 */
export const PLATFORM_ADMIN_EMAIL = 'admin@openworld.local';

export function isPlatformAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === PLATFORM_ADMIN_EMAIL.toLowerCase();
}
