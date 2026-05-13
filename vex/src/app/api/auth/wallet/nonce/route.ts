import {NextResponse} from 'next/server';

import {generateWalletNonce} from '@/lib/auth/nonce';
import {WALLET_NONCE_COOKIE_NAME} from '@/lib/auth/wallet-nonce-cookie';

/** nonce Cookie 有效期（秒） */
const NONCE_MAX_AGE_SEC = 600;

/**
 * GET — 生成 nonce，写入 httpOnly Cookie；同时在 JSON 中返回一次供客户端构造 SIWE（不落 localStorage）。
 */
export async function GET(request: Request) {
  const nonce = generateWalletNonce();

  const res = NextResponse.json({
    data: {nonce},
  });

  res.headers.set('Cache-Control', 'no-store');

  res.cookies.set(WALLET_NONCE_COOKIE_NAME, nonce, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: NONCE_MAX_AGE_SEC,
  });

  const origin = request.headers.get('origin');
  if (origin) {
    res.headers.set('Access-Control-Allow-Origin', origin);
    res.headers.set('Access-Control-Allow-Credentials', 'true');
  }

  return res;
}
