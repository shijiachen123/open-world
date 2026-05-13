import type {User} from '@supabase/supabase-js';

export type AuthMethod = 'google' | 'wallet';

export interface UserProfile {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  email: string | null;
  walletAddress: string | null;
  authMethod: AuthMethod;
}

function shortenAddress(addr: string): string {
  const a = addr.trim();
  if (a.length < 10) return a;
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

/** 根据合成邮箱判断是否为钱包登录占位邮箱 */
function isWalletSyntheticEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.toLowerCase().endsWith('@wallet.local');
}

/**
 * 将 Supabase User 规范为统一的前端展示结构。
 */
export function formatUserProfile(user: User): UserProfile {
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const walletMeta =
    typeof meta?.wallet_address === 'string' ? meta.wallet_address : null;
  const methodMeta = meta?.auth_method === 'wallet' ? 'wallet' : 'google';

  const email = user.email ?? null;
  const walletAddress =
    walletMeta ??
    (isWalletSyntheticEmail(email) && email ? email.replace(/@wallet\.local$/i, '') : null);

  const authMethod: AuthMethod =
    methodMeta === 'wallet' || isWalletSyntheticEmail(email) ? 'wallet' : 'google';

  const rawName =
    typeof meta?.full_name === 'string'
      ? meta.full_name
      : typeof meta?.name === 'string'
        ? meta.name
        : typeof meta?.display_name === 'string'
          ? meta.display_name
          : null;

  const avatarUrl =
    typeof meta?.avatar_url === 'string'
      ? meta.avatar_url
      : typeof meta?.picture === 'string'
        ? meta.picture
        : null;

  let displayName =
    rawName ??
    (email && !isWalletSyntheticEmail(email)
      ? email.split('@')[0] ?? email
      : walletAddress
        ? shortenAddress(walletAddress.startsWith('0x') ? walletAddress : `0x${walletAddress}`)
        : user.id.slice(0, 8));

  if (authMethod === 'wallet' && walletAddress) {
    const checksummedPreview = walletAddress.startsWith('0x')
      ? walletAddress
      : `0x${walletAddress}`;
    displayName = shortenAddress(checksummedPreview);
  }

  return {
    id: user.id,
    displayName,
    avatarUrl: authMethod === 'wallet' ? null : avatarUrl,
    email,
    walletAddress: walletAddress
      ? walletAddress.startsWith('0x')
        ? walletAddress
        : `0x${walletAddress}`
      : null,
    authMethod,
  };
}
