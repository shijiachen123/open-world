/**
 * /api/auth/wallet/verify 简易频率限制（单机内存）。
 * 多实例 / Serverless 横向扩展时请改用 Redis（如 @upstash/ratelimit）。
 */
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 10;

type Bucket = {count: number; resetAt: number};

const buckets = new Map<string, Bucket>();

export function checkWalletVerifyRateLimit(ip: string): {ok: true} | {ok: false; retryAfterSec: number} {
  const now = Date.now();
  let b = buckets.get(ip);
  if (!b || now > b.resetAt) {
    b = {count: 0, resetAt: now + WINDOW_MS};
    buckets.set(ip, b);
  }
  b.count += 1;
  if (b.count > MAX_PER_WINDOW) {
    const retryAfterSec = Math.max(1, Math.ceil((b.resetAt - now) / 1000));
    return {ok: false, retryAfterSec};
  }
  return {ok: true};
}
