import {createServerClient} from '@supabase/ssr';
import {type NextRequest, NextResponse} from 'next/server';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** 需登录才可访问的路径前缀（整块保护） */
const PROTECTED_PREFIXES = ['/dashboard'] as const;

/** `/dev-center` 根与 `/dev-center/[handle]` 人才页公开；仅工作台子路径需登录 */
const DEV_CENTER_AUTH_SEGMENTS = new Set(['agents', 'revenue', 'contests']);

function isProtectedPath(pathname: string): boolean {
  if (PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return true;
  }
  if (pathname === '/profile' || pathname.startsWith('/profile/')) {
    return true;
  }
  if (pathname === '/settlement' || pathname.startsWith('/settlement/')) {
    return true;
  }
  if (pathname === '/dev-portal' || pathname.startsWith('/dev-portal/')) {
    return true;
  }
  if (pathname.startsWith('/account/')) {
    return true;
  }
  if (pathname === '/dev-center') {
    return false;
  }
  if (!pathname.startsWith('/dev-center/')) {
    return false;
  }
  const rest = pathname.slice('/dev-center/'.length);
  const first = rest.split('/')[0] ?? '';
  return DEV_CENTER_AUTH_SEGMENTS.has(first);
}

/**
 * 在 middleware 中刷新 Supabase 会话，并把更新后的 cookie 写回响应；
 * 对受保护路由在校验失败时重定向到首页并带上 `auth=required` 与 `next`，由 AppLayout 打开登录弹窗。
 *
 * @see https://supabase.com/docs/guides/auth/server-side/nextjs
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.next({request});
  }

  const pathname = request.nextUrl.pathname;
  /** 公开页不做会话校验：避免每次点导航都走受保护分支 */
  if (!isProtectedPath(pathname)) {
    return NextResponse.next({request});
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({name, value}) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({name, value, options}) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  /** 用 getSession 读 cookie 会话，避免 getUser 打 Auth 服务导致中间件长时间挂起、前端路由永远不完成 */
  const {
    data: {session},
  } = await supabase.auth.getSession();

  if (!session?.user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/';
    redirectUrl.searchParams.set('auth', 'required');
    redirectUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(redirectUrl);
  }

  return supabaseResponse;
}
