import {createBrowserClient} from '@supabase/ssr';

/**
 * 浏览器端 Supabase（单例）。
 * 支持 NEXT_PUBLIC_SUPABASE_ANON_KEY 或与旧配置兼容的 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY。
 *
 * # 安装（Google 登录无需额外依赖）
 * npm install @supabase/supabase-js @supabase/ssr
 */
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

let browserClient: ReturnType<typeof createBrowserClient> | undefined;

export function getSupabaseBrowserClient(): ReturnType<typeof createBrowserClient> {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      '缺少 NEXT_PUBLIC_SUPABASE_URL 或 NEXT_PUBLIC_SUPABASE_ANON_KEY（或 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY）',
    );
  }
  if (!browserClient) {
    browserClient = createBrowserClient(supabaseUrl, supabaseAnonKey);
  }
  return browserClient;
}
