import {createServerClient} from '@supabase/ssr';
import {cookies} from 'next/headers';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export type CookieStore = Awaited<ReturnType<typeof cookies>>;

/**
 * 服务端 Supabase（基于 Cookie，适用于 Server Component / Route Handler）。
 * Next.js 动态 Cookie 场景需传入 `await cookies()` 的结果或通过专用 Route Handler 封装。
 */
export async function createServerSupabaseClient(): Promise<
  ReturnType<typeof createServerClient>
> {
  const cookieStore = await cookies();
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      '缺少 NEXT_PUBLIC_SUPABASE_URL 或 NEXT_PUBLIC_SUPABASE_ANON_KEY（或 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY）',
    );
  }

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({name, value, options}) => cookieStore.set(name, value, options));
        } catch {
          /* Server Component 内不可写 Cookie；由 middleware / Route Handler 刷新会话 */
        }
      },
    },
  });
}
