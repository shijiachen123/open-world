'use client';

import {motion, useReducedMotion, type Variants} from 'framer-motion';
import Link from 'next/link';

import {formatCentsWithUnit} from '@/lib/fiatDisplay';
import {cn} from '@/lib/utils';

export type SettlementLedgerRowStatus = 'settled' | 'escrowing' | 'processing' | 'completed';

export interface SettlementLedgerRow {
  id: string;
  flowType: 'income' | 'withdraw' | 'escrow';
  occurredAt: string;
  natureTitle: string;
  natureSub: string;
  taskId: string;
  taskTitle: string;
  status: SettlementLedgerRowStatus;
  amountCents: number;
  currency: string;
}

function formatMoney(cents: number, currency: string): string {
  return formatCentsWithUnit(cents, currency);
}

function statusPill(status: SettlementLedgerRowStatus): {label: string; className: string} {
  switch (status) {
    case 'settled':
      return {
        label: '已入账',
        className:
          'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800/30',
      };
    case 'escrowing':
      return {
        label: '托管中',
        className:
          'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-900/20 dark:text-orange-400 dark:border-orange-800/30',
      };
    case 'processing':
      return {
        label: '处理中',
        className:
          'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/20 dark:text-sky-400 dark:border-sky-800/30',
      };
    case 'completed':
      return {
        label: '已完成',
        className:
          'bg-muted text-muted-foreground border-border dark:bg-muted/40 dark:border-border/60',
      };
    default:
      return {label: '—', className: 'bg-muted text-muted-foreground border-border'};
  }
}

function amountClass(row: SettlementLedgerRow): string {
  if (row.flowType === 'escrow' || row.status === 'escrowing') {
    return 'text-orange-600 dark:text-orange-400 tabular-nums';
  }
  if (row.amountCents < 0) {
    return 'text-rose-600 dark:text-rose-400 tabular-nums';
  }
  return 'text-emerald-600 dark:text-emerald-400 tabular-nums';
}

/** 无横向滚动；状态列 max-content + nowrap，保证标签始终单行 */
const gridCols =
  'grid w-full min-w-0 [grid-template-columns:minmax(0,1.6fr)_minmax(0,1.2fr)_max-content_minmax(0,1fr)] gap-x-3 gap-y-1 sm:gap-x-4 sm:gap-y-0';

const headerGrid = gridCols;
const rowGrid = gridCols;

const containerVariants: Variants = {
  visible: {
    transition: {staggerChildren: 0.04, delayChildren: 0.06},
  },
};

const rowVariantsStrong: Variants = {
  hidden: {opacity: 0, y: 14, scale: 0.99, filter: 'blur(3px)'},
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: 'blur(0px)',
    transition: {type: 'spring', stiffness: 420, damping: 28, mass: 0.72},
  },
};

const rowVariantsReduced: Variants = {
  hidden: {opacity: 0},
  visible: {opacity: 1, transition: {duration: 0.2}},
};

type SettlementLedgerTableProps = {
  rows: SettlementLedgerRow[];
  className?: string;
};

export function SettlementLedgerTable({rows, className = ''}: SettlementLedgerTableProps) {
  const reduceMotion = useReducedMotion();
  const rowVariants = reduceMotion ? rowVariantsReduced : rowVariantsStrong;

  return (
    <div className={cn('w-full min-w-0', className)}>
      <div
        className={cn(
          headerGrid,
          'border-b border-border/20 bg-muted/15 px-4 py-3 text-xs font-medium uppercase tracking-wide text-muted-foreground/70 sm:px-6',
        )}
      >
        <div className="min-w-0">事项</div>
        <div className="min-w-0">关联任务</div>
        <div className="shrink-0 whitespace-nowrap">状态</div>
        <div className="min-w-0 text-right">金额</div>
      </div>

      <motion.div variants={containerVariants} initial="hidden" animate="visible">
        {rows.map((r, index) => {
          const pill = statusPill(r.status);
          const taskHref = r.taskId !== '—' ? `/quest-hub#quest-task-${encodeURIComponent(r.taskId)}` : '#';
          return (
            <motion.div key={r.id} variants={rowVariants}>
              <div
                className={cn(
                  rowGrid,
                  'relative px-4 py-2.5 transition-colors hover:bg-muted/30 sm:px-6',
                  index < rows.length - 1 && 'border-b border-border/20',
                )}
              >
                <div className="min-w-0 break-words">
                  <p className="font-medium text-foreground/90">{r.natureTitle}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground/75">{r.natureSub}</p>
                </div>

                <div className="min-w-0 break-words">
                  {r.taskId !== '—' ? (
                    <Link
                      href={taskHref}
                      className="text-sm font-medium text-primary [overflow-wrap:anywhere] hover:underline"
                    >
                      {r.taskTitle}
                    </Link>
                  ) : (
                    <span className="text-sm text-muted-foreground">—</span>
                  )}
                </div>

                <div className="flex shrink-0 items-center justify-self-start whitespace-nowrap">
                  <div
                    className={cn(
                      'inline-flex shrink-0 rounded-lg border px-2 py-1 text-xs font-semibold tracking-wide whitespace-nowrap',
                      pill.className,
                    )}
                  >
                    {pill.label}
                  </div>
                </div>

                <div className="flex min-w-0 items-center justify-end text-right">
                  <span
                    className={cn(
                      'break-all font-mono text-sm font-semibold sm:break-normal sm:whitespace-nowrap',
                      amountClass(r),
                    )}
                  >
                    {formatMoney(r.amountCents, r.currency)}
                  </span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
}
