import {fetchOpenworldUserPrefsRow} from '@/lib/openworld-user-prefs/supabase-client';
import {getSupabaseBrowserClient} from '@/lib/supabase/client';

/** 注册 / 登录页可选身份（与 openworld_user_prefs.app_role 子集一致） */
export type PublicAccountAppRole = 'requester' | 'developer';

const LS_KEY = 'openworld_role_v1';

export function persistPublicAccountRoleChoice(role: PublicAccountAppRole) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(LS_KEY, JSON.stringify(role));
}

function roleLabel(r: PublicAccountAppRole): string {
  return r === 'requester' ? '需求方' : '开发者';
}

/**
 * 登录成功后校验：云端偏好或注册 metadata 中已绑定的 requester/developer
 * 须与用户在表单上选择的身份一致（admin/validator 跳过）。
 */
export async function assertSignedInMatchesPublicRoleChoice(
  selected: PublicAccountAppRole,
): Promise<{ok: true} | {ok: false; message: string}> {
  const supabase = getSupabaseBrowserClient();
  const {
    data: {user},
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    return {ok: false, message: '登录状态异常，请重试'};
  }

  const {row} = await fetchOpenworldUserPrefsRow(user.id);

  if (row) {
    const ar = row.app_role;
    if (ar === 'admin' || ar === 'validator') {
      return {ok: true};
    }
    if (ar === 'requester' || ar === 'developer') {
      if (ar !== selected) {
        return {
          ok: false,
          message: `该账号在系统中为「${roleLabel(ar)}」，请在上方「账号身份」处改选「${roleLabel(ar)}」后再登录。`,
        };
      }
    }
    return {ok: true};
  }

  const meta = user.user_metadata?.openworld_app_role;
  if (meta === 'requester' || meta === 'developer') {
    if (meta !== selected) {
      return {
        ok: false,
        message: `该账号注册为「${roleLabel(meta)}」，请在上方「账号身份」处改选「${roleLabel(meta)}」后再登录。`,
      };
    }
  }

  return {ok: true};
}

export async function signOutAfterFailedRoleCheck() {
  const supabase = getSupabaseBrowserClient();
  await supabase.auth.signOut();
}
