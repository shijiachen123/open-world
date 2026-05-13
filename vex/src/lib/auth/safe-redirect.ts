/**
 * OAuth / 钱包登录完成后的 next 参数白名单（相对路径），防止开放重定向。
 */
const ALLOWED_NEXT_PREFIXES = [
  '/dashboard',
  '/dev-center',
  '/console',
  '/agent',
  '/user',
  '/quest-hub',
  '/notifications',
  '/settlement',
  '/dev-portal',
  '/profile',
  '/account',
] as const;

export function sanitizeAuthRedirectNext(nextParam: string | null): string {
  if (!nextParam || typeof nextParam !== 'string') {
    return '/dashboard';
  }
  const trimmed = nextParam.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return '/dashboard';
  }
  const pathOnly = trimmed.split('?')[0]?.split('#')[0] ?? trimmed;
  const allowed = ALLOWED_NEXT_PREFIXES.some(
    (p) => pathOnly === p || pathOnly.startsWith(`${p}/`),
  );
  return allowed ? trimmed : '/dashboard';
}
