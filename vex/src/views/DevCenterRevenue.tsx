'use client';

import Link from 'next/link';

import {SettlementGateLink} from '@/components/settlement/SettlementGateLink';

/** 收益看板占位数据 */
const MOCK = {
  lifetime_cny: 42890,
  month_cny: 3820,
  withdrawable_cny: 9150,
  active_subscribers: 214,
  calls_30d: 18420,
  new_reviews_30d: 12,
};

export default function DevCenterRevenue() {
  const bars = [
    {label: '第 1 周', pct: 42},
    {label: '第 2 周', pct: 58},
    {label: '第 3 周', pct: 36},
    {label: '第 4 周', pct: 71},
  ];

  return (
    <div className="space-y-10 pb-12">
      <div>
        <h1 className="text-3xl font-light">收益概览</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          规则摘要：新入驻 6 个月内开发者分成 80%，之后 75%；竞赛获奖 Agent 前 12 个月 85%；最低提现 ¥50，
          T+7 到账（详见结算页）。
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-muted/30 p-5 ring-1 ring-border/50">
          <p className="text-xs text-muted-foreground">累计收益</p>
          <p className="mt-2 text-2xl font-semibold">¥{MOCK.lifetime_cny.toLocaleString()}</p>
        </div>
        <div className="rounded-xl bg-muted/30 p-5 ring-1 ring-border/50">
          <p className="text-xs text-muted-foreground">本月预估</p>
          <p className="mt-2 text-2xl font-semibold">¥{MOCK.month_cny.toLocaleString()}</p>
        </div>
        <div className="rounded-xl bg-muted/30 p-5 ring-1 ring-border/50">
          <p className="text-xs text-muted-foreground">可提现余额</p>
          <p className="mt-2 text-2xl font-semibold">¥{MOCK.withdrawable_cny.toLocaleString()}</p>
        </div>
        <div className="rounded-xl bg-muted/30 p-5 ring-1 ring-border/50">
          <p className="text-xs text-muted-foreground">有效订阅用户</p>
          <p className="mt-2 text-2xl font-semibold">{MOCK.active_subscribers}</p>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl bg-muted/30 p-5 ring-1 ring-border/50">
          <h2 className="text-sm font-medium text-foreground">近 30 日调用量（示意）</h2>
          <p className="mt-1 text-3xl font-semibold">{MOCK.calls_30d.toLocaleString()}</p>
          <div className="mt-6 flex h-28 items-end gap-2">
            {bars.map((b) => (
              <div key={b.label} className="flex flex-1 flex-col items-center gap-2">
                <div
                  className="w-full max-w-[48px] rounded-t-md bg-primary/80"
                  style={{height: `${Math.max(12, b.pct)}%`}}
                />
                <span className="text-[10px] text-muted-foreground">{b.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-xl bg-muted/30 p-5 ring-1 ring-border/50">
          <h2 className="text-sm font-medium text-foreground">评价摘要</h2>
          <p className="mt-3 text-sm text-muted-foreground">
            过去 30 天新增 <span className="font-medium text-foreground">{MOCK.new_reviews_30d}</span>{' '}
            条评价。常见关键词：响应速度、文档清晰、边界案例。
          </p>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li className="rounded-lg bg-background/60 px-3 py-2 ring-1 ring-border/40">
              「RAG 客服」— 工单摘要准确度反馈较好。
            </li>
            <li className="rounded-lg bg-background/60 px-3 py-2 ring-1 ring-border/40">
              「PR 评审」— 希望增加自定义规则模板。
            </li>
          </ul>
        </div>
      </section>

      <div className="flex flex-wrap gap-4 text-sm">
        <Link href="/dev-center" className="text-muted-foreground hover:text-foreground">
          ← 工作台首页
        </Link>
        <SettlementGateLink className="text-primary hover:underline">
          结算说明
        </SettlementGateLink>
      </div>
    </div>
  );
}
