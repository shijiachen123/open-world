import {createServerClient} from '@supabase/ssr';
import {type NextRequest, NextResponse} from 'next/server';

import {sanitizeAuthRedirectNext} from '@/lib/auth/safe-redirect';

/**
 * 认证回调（统一入口）：
 * - OAuth（Google）：`code` 换会话
 * - 邮箱确认 / 部分 OTP 链接：`token_hash` + `type` → verifyOtp
 *
 * Supabase Dashboard → Authentication → URL Configuration：
 * - Redirect URLs 中加入 `https://<your-domain>/auth/callback`
 * - 邮箱注册 `signUp` 的 `emailRedirectTo` 应指向本路径（可带 `?next=`）
 */

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

const OTP_TYPES = new Set([
  'signup',
  'email',
  'recovery',
  'invite',
  'magiclink',
  'email_change',
]);

export async function GET(request: NextRequest) {
  const {searchParams} = request.nextUrl;
  const code = searchParams.get('code');
  const token_hash = searchParams.get('token_hash');
  const typeRaw = searchParams.get('type');
  const nextRaw = searchParams.get('next');
  const nextPath = sanitizeAuthRedirectNext(nextRaw);

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.redirect(new URL('/?error=auth_config', request.url));
  }

  const redirectUrl = new URL(nextPath, request.url);
  const response = NextResponse.redirect(redirectUrl);

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({name, value, options}) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  if (code) {
    const {error} = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(new URL('/?error=auth_failed', request.url));
    }
    return response;
  }

  if (token_hash && typeRaw && OTP_TYPES.has(typeRaw)) {
    const {error} = await supabase.auth.verifyOtp({
      type: typeRaw as
        | 'signup'
        | 'email'
        | 'recovery'
        | 'invite'
        | 'magiclink'
        | 'email_change',
      token_hash,
    });
    if (error) {
      return NextResponse.redirect(new URL('/?error=auth_failed', request.url));
    }
    return response;
  }

  return NextResponse.redirect(new URL('/?error=auth_failed', request.url));
}
