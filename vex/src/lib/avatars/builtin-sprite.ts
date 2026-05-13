/** 与 `public/avatars/openworld-default-avatars.png` 雪碧图一致：5×2 共 10 套默认头像 */
export const OPENWORLD_BUILTIN_AVATAR_COLS = 5;
export const OPENWORLD_BUILTIN_AVATAR_ROWS = 2;
export const OPENWORLD_BUILTIN_AVATAR_COUNT =
  OPENWORLD_BUILTIN_AVATAR_COLS * OPENWORLD_BUILTIN_AVATAR_ROWS;

export const OPENWORLD_BUILTIN_AVATAR_SPRITE_PATH = '/avatars/openworld-default-avatars.png';

/** 大厅 RPC / 任务卡片等：无自定义头像 URL 时的占位 token */
export const BUILTIN_AVATAR_REF_PREFIX = 'builtin:';

export function formatBuiltinAvatarRef(index: number): string {
  const i =
    ((Math.floor(index) % OPENWORLD_BUILTIN_AVATAR_COUNT) + OPENWORLD_BUILTIN_AVATAR_COUNT) %
    OPENWORLD_BUILTIN_AVATAR_COUNT;
  return `${BUILTIN_AVATAR_REF_PREFIX}${i}`;
}

export function parseBuiltinAvatarRef(src: string | undefined | null): number | null {
  const s = src?.trim();
  if (!s) return null;
  if (!s.toLowerCase().startsWith(BUILTIN_AVATAR_REF_PREFIX.toLowerCase())) return null;
  const n = Number.parseInt(s.slice(BUILTIN_AVATAR_REF_PREFIX.length), 10);
  if (!Number.isInteger(n) || n < 0 || n >= OPENWORLD_BUILTIN_AVATAR_COUNT) return null;
  return n;
}

/** 无 `registerAvatarStyleIndex` 时的稳定回退（与旧用户数据兼容） */
export function stableBuiltinAvatarStyleIndex(userId: string): number {
  let h = 0;
  for (let i = 0; i < userId.length; i++) h = Math.imul(31, h) + userId.charCodeAt(i);
  return Math.abs(h) % OPENWORLD_BUILTIN_AVATAR_COUNT;
}
