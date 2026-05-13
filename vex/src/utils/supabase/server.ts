import {createServerClient} from '@supabase/ssr';

import {
  createServerSupabaseClient,
  type CookieStore,
} from '@/lib/supabase/server';

export {createServerSupabaseClient};
export type {CookieStore};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** 兼容旧用法：`createClient(await cookies())` */
export function createClient(cookieStore: CookieStore) {
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY (或 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)',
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
          /* Server Component 无法写 Cookie */
        }
      },
    },
  });
}
