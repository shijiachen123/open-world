import type {UserRole} from '@/types/openworld';

/** 开发者中心（/dev-portal）：须已登录且为开发者或管理员 */
export function canAccessDevPortal(role: UserRole, loggedIn: boolean): boolean {
  if (!loggedIn) return false;
  return role === 'developer' || role === 'admin';
}
