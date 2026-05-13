'use client';

import Link from 'next/link';
import {useAdminShelfAgents} from '@/context/AdminShelfAgentContext';
import {DEMO_FAVORITE_AGENT_IDS} from '@/data/seedSubscriptions';
import {formatPricing, formatSubscriberCount, ratingStars} from '@/lib/marketplace-format';

export default function UserFavorites() {
  const {getShelfAgent} = useAdminShelfAgents();
  const agents = DEMO_FAVORITE_AGENT_IDS.map((id) => getShelfAgent(id)).filter(Boolean);

  return (
    <div className="space-y-8 pb-12">
      <div>
        <h1 className="text-3xl font-light">我的收藏</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          收藏条目来自种子列表；收藏状态写入浏览器 localStorage（key{' '}
          <span className="font-mono text-[11px]">openworld_favorite_agents_v1</span>）。
        </p>
      </div>

      {agents.length === 0 ? (
        <p className="text-sm text-muted-foreground">暂无收藏。</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {agents.map((a) =>
            a ? (
              <li key={a.id}>
                <Link
                  href={`/agent/edit/${encodeURIComponent(a.id)}`}
                  className="block overflow-hidden rounded-xl bg-muted/30 ring-1 ring-border/50 transition hover:ring-primary/40"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={a.cover_image_url} alt="" className="h-full w-full object-cover" />
                  </div>
                  <div className="space-y-2 p-4">
                    <h2 className="font-medium leading-snug">{a.name}</h2>
                    <p className="line-clamp-2 text-xs text-muted-foreground">{a.summary}</p>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span>{formatPricing(a.pricing_mode, a.price)}</span>
                      <span>{ratingStars(a.rating_avg)}</span>
                      <span>{formatSubscriberCount(a.subscriber_count)} 订阅</span>
                    </div>
                  </div>
                </Link>
              </li>
            ) : null,
          )}
        </ul>
      )}

      <div className="flex flex-wrap gap-4 text-sm">
        <Link href="/" className="text-primary hover:underline">
          首页
        </Link>
        <Link href="/user/subscriptions" className="text-muted-foreground hover:text-foreground">
          我的订阅
        </Link>
      </div>
    </div>
  );
}
