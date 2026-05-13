'use client';

import {
  AlertCircle,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Download,
  Settings2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {useCallback, useEffect, useMemo, useState} from 'react';

import {Button} from '@/components/ui/button';
import {
  SettlementLedgerTable,
  type SettlementLedgerRow,
  type SettlementLedgerRowStatus,
} from '@/components/ui/settlement-ledger-table';
import {WithdrawToAlipayDialog} from '@/components/settlement/WithdrawToAlipayDialog';
import {useSupabaseSessionUser} from '@/hooks/useSupabaseSessionUser';
import {fetchOpenworldSettlementSnapshot} from '@/lib/settlement/supabase-settlement';
import {cn} from '@/lib/utils';

/** 流水筛选 tab */
type LedgerTab = 'all' | 'income' | 'withdraw' | 'escrow';

type LedgerRow = SettlementLedgerRow;

function statusPill(status: SettlementLedgerRowStatus): {label: string; className: string} {
  switch (status) {
    case 'settled':
      return {label: '已入账', className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'};
    case 'escrowing':
      return {label: '托管中', className: 'bg-orange-500/15 text-orange-700 dark:text-orange-400'};
    case 'processing':
      return {label: '处理中', className: 'bg-sky-500/15 text-sky-700 dark:text-sky-400'};
    case 'completed':
      return {label: '已完成', className: 'bg-muted text-muted-foreground'};
    default:
      return {label: '—', className: 'bg-muted text-muted-foreground'};
  }
}

const TAB_ITEMS: Array<{id: LedgerTab; label: string}> = [
  {id: 'all', label: '全部'},
  {id: 'income', label: '收入'},
  {id: 'withdraw', label: '提现'},
  {id: 'escrow', label: '托管中'},
];

const PAGE_SIZE = 10;

/** 支付宝脱敏占位（收款账户未接表前仅展示样式） */
const PLACEHOLDER_ALIPAY_MASK = '未绑定';

export default function Settlement() {
  const {user, loading: authLoading} = useSupabaseSessionUser();
  /** Supabase 会多次下发新 User 引用；用 id 稳定 deps，避免反复 RPC 导致一直 loading */
  const userId = user?.id ?? null;
  const [tab, setTab] = useState<LedgerTab>('all');
  const [page, setPage] = useState(1);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawNotice, setWithdrawNotice] = useState<string | null>(null);
  const [ledgerRows, setLedgerRows] = useState<LedgerRow[]>([]);
  const [withdrawableYuan, setWithdrawableYuan] = useState(0);
  const [escrowYuan, setEscrowYuan] = useState(0);
  const [monthIncomeYuan, setMonthIncomeYuan] = useState(0);
  const [prevMonthIncomeYuan, setPrevMonthIncomeYuan] = useState(0);
  const [snapshotLoading, setSnapshotLoading] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);

  const loadSnapshot = useCallback(async () => {
    if (!userId) {
      setLedgerRows([]);
      setWithdrawableYuan(0);
      setEscrowYuan(0);
      setMonthIncomeYuan(0);
      setPrevMonthIncomeYuan(0);
      setSnapshotError(null);
      setSnapshotLoading(false);
      return;
    }
    setSnapshotLoading(true);
    setSnapshotError(null);
    try {
      const res = await fetchOpenworldSettlementSnapshot();
      if (!res.ok) {
        setSnapshotError(res.error);
        return;
      }
      setWithdrawableYuan(res.snapshot.withdrawableYuan);
      setEscrowYuan(res.snapshot.escrowYuan);
      setMonthIncomeYuan(res.snapshot.monthIncomeYuan);
      setPrevMonthIncomeYuan(res.snapshot.prevMonthIncomeYuan);
      setLedgerRows(res.snapshot.ledger);
    } finally {
      setSnapshotLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (authLoading) return;
    void loadSnapshot();
  }, [authLoading, loadSnapshot]);

  const monthGrowthPct = useMemo(() => {
    if (prevMonthIncomeYuan <= 0) return monthIncomeYuan > 0 ? null : 0;
    return ((monthIncomeYuan - prevMonthIncomeYuan) / prevMonthIncomeYuan) * 100;
  }, [monthIncomeYuan, prevMonthIncomeYuan]);

  const filtered = useMemo(() => {
    return ledgerRows.filter((r) => {
      if (tab === 'all') {
        /* ok */
      } else if (tab === 'income') {
        if (!(r.flowType === 'income' && r.status === 'settled')) return false;
      } else if (tab === 'withdraw') {
        if (r.flowType !== 'withdraw') return false;
      } else if (tab === 'escrow') {
        if (!(r.flowType === 'escrow' || r.status === 'escrowing')) return false;
      }

      if (fromDate) {
        const d = r.occurredAt.slice(0, 10);
        if (d < fromDate) return false;
      }
      if (toDate) {
        const d = r.occurredAt.slice(0, 10);
        if (d > toDate) return false;
      }
      return true;
    });
  }, [tab, fromDate, toDate, ledgerRows]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  const exportCsv = useCallback(() => {
    const header = ['时间', '性质', '任务ID', '任务', '状态', '金额(分)'];
    const lines = [
      header.join(','),
      ...filtered.map((r) =>
        [
          r.occurredAt,
          `"${r.natureTitle}"`,
          r.taskId,
          `"${(r.taskTitle || '').replace(/"/g, '""')}"`,
          statusPill(r.status).label,
          String(r.amountCents),
        ].join(','),
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `openworld-settlement-ledger-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [filtered]);

  return (
    <div className="space-y-10 pb-16">
      <div>
        <h1 className="text-3xl font-light tracking-tight">资金结算</h1>
        {snapshotError ? (
          <p className="mt-2 text-sm text-destructive" role="alert">
            加载结算数据失败：{snapshotError}
          </p>
        ) : null}
      </div>

      {/* 模块一：资金卡片 */}
      <div className="grid gap-4 lg:grid-cols-4 lg:gap-5">
        <div className="relative overflow-hidden rounded-2xl border border-primary/35 bg-primary p-6 text-primary-foreground shadow-md lg:col-span-2 lg:min-h-[200px]">
          <div className="pointer-events-none absolute -right-8 -top-8 size-40 rounded-full bg-primary-foreground/10" />
          <div className="relative flex h-full flex-col justify-between gap-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-primary-foreground/75">
                  可提现余额
                </p>
                <p className="mt-2 font-mono text-3xl font-semibold tracking-tight tabular-nums md:text-4xl">
                  {snapshotLoading && userId
                    ? '…'
                    : withdrawableYuan.toLocaleString('zh-CN', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                </p>
                <p className="mt-1 text-xs text-primary-foreground/70">
                  人民币 · 数据来自服务端：当前为已完成任务赏金合计（提现扣减接入后将与账务对齐）
                </p>
              </div>
              <Wallet className="size-10 shrink-0 opacity-90" aria-hidden />
            </div>
            <Button
              type="button"
              size="lg"
              className="w-full max-w-xs bg-primary-foreground text-primary hover:bg-primary-foreground/90"
              onClick={() => setWithdrawOpen(true)}
            >
              申请提现
            </Button>
          </div>
        </div>

        <div className="rounded-2xl border border-orange-500/40 bg-orange-500/10 p-6 text-foreground shadow-sm dark:bg-orange-950/30">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-orange-800 dark:text-orange-300">
              托管中
            </p>
            <AlertCircle className="size-5 shrink-0 text-orange-600 dark:text-orange-400" aria-hidden />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums text-orange-950 dark:text-orange-100">
            {snapshotLoading && userId
              ? '…'
              : escrowYuan.toLocaleString('zh-CN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-orange-900/80 dark:text-orange-200/80">
            进行中的任务资金已锁定，验收通过前不会进入可提现余额。
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm ring-1 ring-border/60">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">本月累计收入</p>
            <TrendingUp className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          </div>
          <p className="mt-3 font-mono text-2xl font-semibold tabular-nums">
            {snapshotLoading && userId
              ? '…'
              : monthIncomeYuan.toLocaleString('zh-CN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
            <TrendingUp className="size-3.5" aria-hidden />
            {snapshotLoading && userId
              ? '…'
              : monthGrowthPct === null
                ? '本月有新入账'
                : monthGrowthPct === 0
                  ? '环比持平'
                  : `环比 ${monthGrowthPct >= 0 ? '+' : ''}${monthGrowthPct.toFixed(1)}%`}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">含本自然月内结算入账的验收款，不含未释放托管</p>
        </div>
      </div>

      {withdrawNotice ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-100/90"
        >
          {withdrawNotice}
        </div>
      ) : null}

      <WithdrawToAlipayDialog
        open={withdrawOpen}
        onOpenChange={setWithdrawOpen}
        availableYuan={withdrawableYuan}
        alipayMask={PLACEHOLDER_ALIPAY_MASK}
        onSubmitted={(amt) => {
          setWithdrawNotice(
            `已受理一笔 ¥${amt.toLocaleString('zh-CN', {minimumFractionDigits: 2, maximumFractionDigits: 2})} 的支付宝提现申请（演示环境不会真实打款，到账进度可在「提现」流水中查看）。`,
          );
          void loadSnapshot();
        }}
      />

      {/* 模块二：收款账户 */}
      <section className="flex flex-col gap-3 rounded-xl border border-border bg-muted/20 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium text-muted-foreground">收款账户</p>
          <p className="truncate text-sm font-medium text-foreground">支付宝 · {PLACEHOLDER_ALIPAY_MASK}（默认）</p>
          <p className="text-xs text-muted-foreground">当前仅支持一个默认账户；后续支持银行卡与多账户切换。</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 gap-2"
          onClick={() => alert('管理收款账户（添加 / 切换 / 解绑）')}
        >
          <Settings2 className="size-4" aria-hidden />
          管理
        </Button>
      </section>

      {/* 模块三：筛选条 */}
      <div className="flex flex-col gap-4 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-muted/30 p-1">
          {TAB_ITEMS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setPage(1);
              }}
              className={cn(
                'rounded-md px-3 py-2 text-sm font-medium transition-colors',
                tab === t.id ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-background px-2 py-1.5">
            <CalendarRange className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="rounded border-0 bg-transparent text-xs outline-none"
              aria-label="开始日期"
            />
            <span className="text-muted-foreground">—</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="rounded border-0 bg-transparent text-xs outline-none"
              aria-label="结束日期"
            />
          </div>
          <Button type="button" variant="secondary" size="sm" className="gap-2" onClick={exportCsv}>
            <Download className="size-4" aria-hidden />
            导出 CSV
          </Button>
        </div>
      </div>

      {/* 模块四：流水表（Leads 风格栅格 + 入场动效，数据与筛选逻辑不变） */}
      <div className="min-w-0 overflow-hidden rounded-2xl border border-border/50 bg-card shadow-sm">
        <SettlementLedgerTable rows={pageRows} />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-4 py-3">
          <p className="text-xs text-muted-foreground">
            共 {filtered.length} 条 · 每页 {PAGE_SIZE} 条
          </p>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              aria-label="上一页"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="min-w-[4rem] text-center text-xs text-muted-foreground">
              {currentPage} / {pageCount}
            </span>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8"
              disabled={currentPage >= pageCount}
              onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
              aria-label="下一页"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
