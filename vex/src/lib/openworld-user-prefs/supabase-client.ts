import {getSupabaseBrowserClient} from '@/lib/supabase/client';
import {isPlatformAdminEmail} from '@/lib/auth/platform-admin';
import type {DeveloperProfile, UserRole} from '@/types/openworld';

export const OPENWORLD_USER_PREFS_TABLE = 'openworld_user_prefs';

export type OpenworldAccountKind = 'normal' | 'test';

export type OpenworldUserPrefsRow = {
  user_id: string;
  app_role: UserRole;
  developer_profile: unknown;
  account_kind: OpenworldAccountKind;
  updated_at: string;
};

export async function fetchOpenworldUserPrefsRow(
  userId: string,
): Promise<{row: OpenworldUserPrefsRow | null; error: string | null}> {
  try {
    const supabase = getSupabaseBrowserClient();
    const {data, error} = await supabase
      .from(OPENWORLD_USER_PREFS_TABLE)
      .select('user_id, app_role, developer_profile, account_kind, updated_at')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) return {row: null, error: error.message};
    return {row: data as OpenworldUserPrefsRow | null, error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {row: null, error: msg};
  }
}

export async function upsertMyOpenworldUserPrefs(params: {
  app_role: UserRole;
  developer_profile: DeveloperProfile;
}): Promise<{error: string | null}> {
  try {
    const supabase = getSupabaseBrowserClient();
    const {
      data: {user},
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) return {error: 'not_signed_in'};

    if (params.app_role === 'admin' && !isPlatformAdminEmail(user.email)) {
      return {error: '仅内置平台管理员邮箱可将角色设为 admin'};
    }

    const {error} = await supabase.from(OPENWORLD_USER_PREFS_TABLE).upsert(
      {
        user_id: user.id,
        app_role: params.app_role,
        developer_profile: params.developer_profile as unknown as Record<string, unknown>,
      },
      {onConflict: 'user_id'},
    );

    if (error) return {error: error.message};
    return {error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {error: msg};
  }
}

/** 控制台「用户管理」：仅当当前 JWT 用户在库中为 admin 时 RLS 放行 */
export async function fetchAllOpenworldUserPrefs(): Promise<{
  rows: OpenworldUserPrefsRow[];
  error: string | null;
}> {
  try {
    const supabase = getSupabaseBrowserClient();
    const {data, error} = await supabase
      .from(OPENWORLD_USER_PREFS_TABLE)
      .select('user_id, app_role, developer_profile, account_kind, updated_at')
      .order('updated_at', {ascending: false});

    if (error) return {rows: [], error: error.message};
    return {rows: (data ?? []) as OpenworldUserPrefsRow[], error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {rows: [], error: msg};
  }
}

export async function adminUpdateOpenworldUserPrefsRole(
  targetUserId: string,
  app_role: UserRole,
): Promise<{error: string | null}> {
  try {
    const supabase = getSupabaseBrowserClient();
    const {data, error} = await supabase.rpc('openworld_admin_set_user_prefs_role', {
      p_target_user_id: targetUserId,
      p_app_role: app_role,
    });
    if (error) return {error: error.message};
    const payload = data as {ok?: boolean; error?: string | null} | null;
    if (!payload?.ok) {
      const code = payload?.error ?? 'unknown';
      const msg =
        code === 'only_platform_admin_email'
          ? '仅 admin@openworld.local 可设为平台管理员'
          : code === 'forbidden'
            ? '无权限'
            : code === 'prefs_not_found'
              ? '该用户尚无偏好记录'
              : code === 'invalid_role'
                ? '无效角色'
                : String(code);
      return {error: msg};
    }
    return {error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {error: msg};
  }
}
