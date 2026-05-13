'use client';

import Link from 'next/link';
import {RefreshCw} from 'lucide-react';
import {Badge} from '@/components/ui/badge';
import {Button, buttonVariants} from '@/components/ui/button';
import {cn} from '@/lib/utils';
import {useSupabaseAgentTaskRows} from '@/hooks/useSupabaseAgentTaskRows';
import type {AgentTaskRow} from '@/lib/agent-tasks/supabase-tasks';
import type {TaskStatus, TaskType} from '@/types/openworld';

const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  pending_claim: '待领取',
  in_progress: '进行中',
  pending_review: '待验收',
  pending_settlement: '待结算',
  completed: '已完成',
  cancelled: '已取消',
};

const TASK_TYPE_LABEL: Record<TaskType, string> = {
  b2b_plugin: 'B2B 插件',
  c2c_agent: 'C2C Agent',
  hackathon: '黑客松',
};

function statusVariant(
  s: TaskStatus,
): 'default' | 'secondary' | 'destructive' | 'outline' {
  if (s === 'completed') return 'default';
  if (s === 'cancelled') return 'destructive';
  if (s === 'pending_review' || s === 'pending_settlement') return 'secondary';
  return 'outline';
}

function shortId(id: string): string {
  if (id.length <= 12) return id;
  return `${id.slice(0, 8)}…`;
}

function formatBounty(row: AgentTaskRow): string {
  const n = Number(row.bounty_amount);
  const cur = row.bounty_currency || 'CNY';
  if (!Number.isFinite(n)) return `— ${cur}`;
  return `${n.toLocaleString('zh-CN', {maximumFractionDigits: 2})} ${cur}`;
}

export default function ConsoleTasksPage() {
  const {rows, loading, error, refresh} = useSupabaseAgentTaskRows();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">任务审核</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            列表数据来自 Supabase 表 <span className="font-mono text-xs">agent_tasks</span>
            。「任务设置」可改<strong>招募/开发/验收天数</strong>与<strong>开发起点</strong>，亦可单独改流程状态；「前台详情」打开用户侧任务弹窗。
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-2"
          disabled={loading}
          onClick={() => void refresh()}
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} aria-hidden />
          刷新
        </Button>
      </div>

      {error ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          加载失败：{error}
        </p>
      ) : null}

      {loading && rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">正在拉取任务列表…</p>
      ) : null}

      {!loading && rows.length === 0 && !error ? (
        <p className="text-sm text-muted-foreground">暂无任务记录。</p>
      ) : null}

      {rows.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[1024px] text-left text-sm">
            <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">标题</th>
                <th className="px-4 py-3 font-medium">类型</th>
                <th className="px-4 py-3 font-medium">发布者</th>
                <th className="px-4 py-3 font-medium">领取者</th>
                <th className="px-4 py-3 font-medium">状态</th>
                <th className="px-4 py-3 font-medium">赏金</th>
                <th className="px-4 py-3 font-medium">截止</th>
                <th className="px-4 py-3 font-medium">创建时间</th>
                <th className="px-4 py-3 font-medium text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border/60 last:border-0">
                  <td className="max-w-[220px] px-4 py-3">
                    <div className="truncate font-medium" title={row.title}>
                      {row.title}
                    </div>
                    <div className="font-mono text-[11px] text-muted-foreground">{row.id}</div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                    {TASK_TYPE_LABEL[row.type as TaskType] ?? row.type}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                    <span title={row.publisher_id}>{shortId(row.publisher_id)}</span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                    {row.assignee_id ? (
                      <span title={row.assignee_id}>{shortId(row.assignee_id)}</span>
                    ) : (
                      <span className="text-muted-foreground/70">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={statusVariant(row.status as TaskStatus)}>
                      {TASK_STATUS_LABEL[row.status as TaskStatus] ?? row.status}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 tabular-nums">{formatBounty(row)}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{row.deadline}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                    {new Date(row.created_at).toLocaleString('zh-CN', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      <Link
                        href={`/console/tasks/${encodeURIComponent(row.id)}`}
                        className={cn(buttonVariants({variant: 'default', size: 'sm'}), 'inline-flex')}
                      >
                        任务设置
                      </Link>
                      <Link
                        href={`/quest-hub?task=${encodeURIComponent(row.id)}`}
                        className={cn(buttonVariants({variant: 'outline', size: 'sm'}), 'inline-flex')}
                      >
                        前台详情
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
