import {createServerClient} from '@supabase/ssr';
import {type NextRequest, NextResponse} from 'next/server';

import {WALLET_NONCE_COOKIE_NAME} from '@/lib/auth/wallet-nonce-cookie';

/**
 * 服务端登出：在 Response 上写入 Supabase 清除会话后的 Set-Cookie，
 * 解决仅调用浏览器 `signOut()` 时 Cookie 未正确失效、刷新后仍为已登录的问题。
 */
export async function POST(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json(
      {data: null, error: {message: '未配置 Supabase，无法服务端登出'}},
      {status: 503},
    );
  }

  const jsonResponse = NextResponse.json({data: {ok: true as const}});

  jsonResponse.cookies.set(WALLET_NONCE_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({name, value, options}) =>
          jsonResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  const {error} = await supabase.auth.signOut({scope: 'global'});
  if (error) {
    return NextResponse.json(
      {data: null, error: {message: error.message || '登出失败'}},
      {status: 400},
    );
  }

  jsonResponse.headers.set('Cache-Control', 'no-store');
  return jsonResponse;
}
