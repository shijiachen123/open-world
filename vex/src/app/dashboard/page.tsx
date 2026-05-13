import Link from 'next/link';

import {createServerSupabaseClient} from '@/lib/supabase/server';
import {formatUserProfile} from '@/lib/auth/getProfile';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabase = await createServerSupabaseClient();
  const {
    data: {user},
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="mx-auto max-w-lg space-y-4 p-8">
        <h1 className="text-2xl font-semibold">控制台</h1>
        <p className="text-sm text-muted-foreground">未检测到登录会话，请从首页打开登录。</p>
        <Link href="/" className="text-sm text-primary underline">
          返回首页
        </Link>
      </div>
    );
  }

  const profile = formatUserProfile(user);

  return (
    <div className="mx-auto max-w-lg space-y-6 p-8">
      <h1 className="text-2xl font-semibold">控制台</h1>
      <div className="rounded-xl border border-border bg-card p-4 text-sm">
        <div className="space-y-1">
          <p>
            <span className="text-muted-foreground">显示名：</span>
            {profile.displayName}
          </p>
          <p>
            <span className="text-muted-foreground">登录方式：</span>
            {profile.authMethod === 'google' ? 'Google' : '钱包'}
          </p>
          {profile.email ? (
            <p className="break-all font-mono text-xs">
              <span className="text-muted-foreground">邮箱：</span>
              {profile.email}
            </p>
          ) : null}
          {profile.walletAddress ? (
            <p className="break-all font-mono text-xs">
              <span className="text-muted-foreground">钱包：</span>
              {profile.walletAddress}
            </p>
          ) : null}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        此为登录后的占位控制台页；可按业务替换为真实工作台路由。
      </p>
    </div>
  );
}
