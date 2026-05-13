'use client';

import type {User} from '@supabase/supabase-js';
import {useEffect, useState} from 'react';

import {getSupabaseBrowserClient} from '@/lib/supabase/client';

/**
 * 浏览器端 Supabase 会话（用于导航栏登录态 UI）。
 */
export function useSupabaseSessionUser(): {
  user: User | null;
  loading: boolean;
} {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    let safetyTimer: ReturnType<typeof setTimeout> | undefined;

    const endLoading = () => {
      if (!cancelled) setLoading(false);
    };

    try {
      const supabase = getSupabaseBrowserClient();

      // 与 getSession 并行：INITIAL_SESSION 等会先到达，避免仅依赖 getSession 时 loading 永远不结束
      const {data} = supabase.auth.onAuthStateChange((_event, session) => {
        if (cancelled) return;
        setUser(session?.user ?? null);
        endLoading();
      });
      unsubscribe = () => data.subscription.unsubscribe();

      void supabase.auth
        .getSession()
        .then(({data: {session}, error}) => {
          if (cancelled) return;
          if (error) setUser(null);
          else setUser(session?.user ?? null);
          endLoading();
        })
        .catch(() => {
          if (cancelled) return;
          setUser(null);
          endLoading();
        });

      safetyTimer = window.setTimeout(() => endLoading(), 4000);
    } catch {
      if (!cancelled) {
        setUser(null);
        setLoading(false);
      }
    }

    return () => {
      cancelled = true;
      unsubscribe?.();
      if (safetyTimer != null) window.clearTimeout(safetyTimer);
    };
  }, []);

  return {user, loading};
}
