import {
  OPENWORLD_BUILTIN_AVATAR_COUNT,
  stableBuiltinAvatarStyleIndex,
} from '@/lib/avatars/builtin-sprite';
import type {DeveloperProfile} from '@/types/openworld';

export type ResolvedProfileAvatar =
  | {kind: 'image'; src: string}
  | {kind: 'builtin'; index: number};

function builtinIndexFromProfile(profile: DeveloperProfile, userId: string): number {
  const r = profile.registerAvatarStyleIndex;
  if (
    typeof r === 'number' &&
    Number.isInteger(r) &&
    r >= 0 &&
    r < OPENWORLD_BUILTIN_AVATAR_COUNT
  ) {
    return r;
  }
  return stableBuiltinAvatarStyleIndex(userId);
}

/**
 * 头像展示优先级：自定义 `profileAvatarUrl` → OAuth 等 `authAvatarUrl` → 注册默认随机套系（或 userId 稳定回退）。
 */
export function resolveDeveloperProfileAvatar(
  profile: DeveloperProfile,
  userId: string,
  authAvatarUrl: string | null | undefined,
): ResolvedProfileAvatar {
  const custom = profile.profileAvatarUrl?.trim();
  if (custom) return {kind: 'image', src: custom};
  const oauth = authAvatarUrl?.trim();
  if (oauth) return {kind: 'image', src: oauth};
  return {kind: 'builtin', index: builtinIndexFromProfile(profile, userId)};
}
