'use client';

import Link from 'next/link';
import {Badge} from '@/components/ui/badge';
import {useAdminShelfAgents} from '@/context/AdminShelfAgentContext';
import {DEMO_SUBSCRIPTIONS, DEMO_USER_ID} from '@/data/seedSubscriptions';
import {formatPricing} from '@/lib/marketplace-format';
import type {SubscriptionStatus} from '@/types/marketplace-prd';

const SUB_STATUS: Record<SubscriptionStatus, string> = {
  active: '生效中',
  expired: '已过期',
  cancelled: '已取消',
  refunded: '已退款',
};

export default function UserSubscriptions() {
  const {getShelfAgent} = useAdminShelfAgents();
  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="text-3xl font-light">我的订阅</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          用户 <span className="font-mono text-xs">{DEMO_USER_ID}</span>；自动续费与退款规则见 PRD。
        </p>
      </div>

      <div className="space-y-4">
        {DEMO_SUBSCRIPTIONS.map((sub) => {
          const agent = getShelfAgent(sub.agent_id);
          const priceLabel = agent
            ? formatPricing(agent.pricing_mode, agent.price)
            : `套餐 ${sub.plan_type}`;
          return (
            <article
              key={sub.id}
              className="flex flex-col gap-4 rounded-xl bg-muted/30 p-5 ring-1 ring-border/50 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-medium">{sub.agent_name}</h2>
                  <Badge variant="secondary">{SUB_STATUS[sub.status]}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {priceLabel} · 实付 ¥{sub.price_paid}
                </p>
                <p className="text-xs text-muted-foreground">
                  开始 {new Date(sub.started_at).toLocaleDateString()}
                  {sub.expires_at ? ` · 到期 ${new Date(sub.expires_at).toLocaleDateString()}` : ''}
                </p>
                <p className="text-xs text-muted-foreground">
                  自动续费：{sub.auto_renew ? '已开启' : '未开启'}
                </p>
              </div>
              <div className="flex shrink-0 flex-col gap-2 sm:items-end">
                <Link
                  href={`/agent/edit/${encodeURIComponent(agent?.id ?? sub.agent_id)}`}
                  className="rounded-lg bg-primary px-4 py-2 text-center text-sm font-medium text-primary-foreground hover:opacity-90"
                >
                  查看 Agent
                </Link>
                <button
                  type="button"
                  disabled
                  className="text-xs text-muted-foreground underline decoration-dotted"
                  title="账单详情即将上线"
                >
                  账单与用量（占位）
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-4 text-sm">
        <Link href="/dev-center/agents" className="text-primary hover:underline">
          开发者 Agent 列表
        </Link>
        <Link href="/user/favorites" className="text-muted-foreground hover:text-foreground">
          我的收藏
        </Link>
      </div>
    </div>
  );
}
