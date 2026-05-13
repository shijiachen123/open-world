'use client';

import type {User} from '@supabase/supabase-js';

import {Badge} from '@/components/ui/badge';
import {formatUserProfile} from '@/lib/auth/getProfile';

type Props = {
  sessionUser: User;
};

export default function AccountSettingsPage({sessionUser}: Props) {
  const auth = formatUserProfile(sessionUser);

  return (
    <div className="mx-auto max-w-2xl space-y-10 pb-16">
      <div>
        <h1 className="text-3xl font-light tracking-tight">账户设置</h1>
        <p className="mt-2 text-sm text-muted-foreground">部分项只读；语言切换在头像菜单中。</p>
      </div>

      <section className="space-y-4 rounded-xl border border-border bg-card/50 p-6">
        <h2 className="text-sm font-medium text-muted-foreground">登录身份</h2>
        <dl className="space-y-3 text-sm">
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-muted-foreground">用户 ID</dt>
            <dd className="font-mono text-xs">{sessionUser.id}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-muted-foreground">登录方式</dt>
            <dd>
              <Badge variant="outline">{auth.authMethod === 'wallet' ? '钱包' : 'OAuth / 邮箱'}</Badge>
            </dd>
          </div>
          {auth.email && !auth.email.endsWith('@wallet.local') ? (
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-muted-foreground">邮箱</dt>
              <dd>{auth.email}</dd>
            </div>
          ) : null}
          {auth.walletAddress ? (
            <div className="flex flex-wrap justify-between gap-2">
              <dt className="text-muted-foreground">钱包</dt>
              <dd className="font-mono text-xs break-all">{auth.walletAddress}</dd>
            </div>
          ) : null}
        </dl>
      </section>

      <section className="rounded-xl border border-dashed border-border/80 bg-muted/20 p-6 text-sm text-muted-foreground">
        通知偏好、两步验证、API 密钥等将在此扩展；当前为占位布局。
      </section>
    </div>
  );
}
