'use client';

import Link from 'next/link';
import {useAdminShelfAgents} from '@/context/AdminShelfAgentContext';
import {DEMO_DEVELOPER_ID} from '@/data/seedMarketplace';
import {formatPricing} from '@/lib/marketplace-format';
import type {AgentListingStatus} from '@/types/marketplace-prd';

const STATUS_LABEL: Record<AgentListingStatus, string> = {
  draft: '草稿',
  reviewing: '审核中',
  approved: '已上架',
  rejected: '已驳回',
};

export default function DevCenterAgents() {
  const {listAgentsByDeveloper} = useAdminShelfAgents();
  const agents = listAgentsByDeveloper(DEMO_DEVELOPER_ID).sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
  );

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-light">我的 Agent</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            开发者 <span className="font-mono text-xs">{DEMO_DEVELOPER_ID}</span> 名下的条目；草稿与审核中不向订阅用户展示。
          </p>
        </div>
        <Link
          href="/agent/create"
          className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          + 新建 Agent
        </Link>
      </div>

      {agents.length === 0 ? (
        <p className="text-sm text-muted-foreground">暂无 Agent，点击右上角新建。</p>
      ) : (
        <div className="overflow-x-auto rounded-xl ring-1 ring-border/50">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">名称</th>
                <th className="px-4 py-3 font-medium">状态</th>
                <th className="px-4 py-3 font-medium">定价</th>
                <th className="px-4 py-3 font-medium">订阅</th>
                <th className="px-4 py-3 font-medium">更新</th>
                <th className="px-4 py-3 font-medium text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {agents.map((a) => (
                <tr key={a.id} className="border-t border-border/40">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{a.name}</p>
                    <p className="line-clamp-1 text-xs text-muted-foreground">{a.summary}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        a.status === 'approved'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : a.status === 'rejected'
                            ? 'text-destructive'
                            : 'text-muted-foreground'
                      }
                    >
                      {STATUS_LABEL[a.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{formatPricing(a.pricing_mode, a.price)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{a.subscriber_count}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {new Date(a.updated_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <Link href={`/agent/edit/${encodeURIComponent(a.id)}`} className="text-primary hover:underline">
                        编辑
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Link href="/dev-center" className="text-sm text-muted-foreground hover:text-foreground">
        ← 工作台首页
      </Link>
    </div>
  );
}
