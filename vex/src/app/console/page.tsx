'use client';

import Link from 'next/link';
import {buttonVariants} from '@/components/ui/button';
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from '@/components/ui/card';
import {cn} from '@/lib/utils';
import {useSupabaseAgentTaskRows} from '@/hooks/useSupabaseAgentTaskRows';
import type {TaskStatus} from '@/types/openworld';

export default function ConsoleHomePage() {
  const {rows, loading, error} = useSupabaseAgentTaskRows();

  const count = (s: TaskStatus) => rows.filter((r) => r.status === s).length;

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">控制台概览</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          统计来自 Supabase <span className="font-mono text-xs">agent_tasks</span>
          ，与任务大厅列表一致。
          {loading ? ' 正在同步…' : null}
          {error ? ` 同步出错：${error}` : null}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>待领取</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{count('pending_claim')}</CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              href="/console/tasks"
              className={cn(buttonVariants({variant: 'secondary', size: 'sm'}), 'inline-flex')}
            >
              查看列表
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>进行中</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{count('in_progress')}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>待验收</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{count('pending_review')}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>待结算</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{count('pending_settlement')}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>已完成</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{count('completed')}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardDescription>其他</CardDescription>
          <CardTitle className="text-xl tabular-nums">
            已取消 {count('cancelled')} · 全部 {rows.length}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Link href="/console/tasks" className={cn(buttonVariants({variant: 'outline', size: 'sm'}), 'inline-flex')}>
            打开任务列表
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
