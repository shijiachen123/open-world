'use client';

/**
 * Google OAuth（Supabase Provider）。
 * Google 登录无需 next-auth 等额外依赖 —— 使用 Supabase Auth 内置 Provider 即可。
 */

import {Loader2} from 'lucide-react';
import {useState} from 'react';

import {getSupabaseBrowserClient} from '@/lib/supabase/client';

type Props = {
  /** 登录成功后写入 `/auth/callback?next=`（经服务端白名单校验） */
  nextPath?: string;
  className?: string;
};

export function GoogleSignInButton({nextPath = '/dashboard', className}: Props) {
  const [loading, setLoading] = useState(false);

  async function handleClick() {
    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const origin = window.location.origin;
      const nextEnc = encodeURIComponent(nextPath);
      const {error} = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${origin}/auth/callback?next=${nextEnc}`,
        },
      });
      if (error) {
        setLoading(false);
        alert(error.message);
      }
    } catch (e) {
      setLoading(false);
      const msg = e instanceof Error ? e.message : 'Google 登录启动失败';
      alert(msg);
    }
  }

  return (
    <button
      type="button"
      role="button"
      aria-label="使用 Google 登录"
      disabled={loading}
      onClick={() => void handleClick()}
      className={
        className ??
        'flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-50'
      }
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      {loading ? '跳转中…' : '使用 Google 登录'}
    </button>
  );
}
