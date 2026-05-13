'use client';

import {Loader2, Smartphone} from 'lucide-react';
import {useCallback, useEffect, useId, useMemo, useState} from 'react';

import {Button} from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {cn} from '@/lib/utils';

function formatYuan(n: number): string {
  return n.toLocaleString('zh-CN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
}

function parseAmountInput(raw: string): number | null {
  const t = raw.trim().replace(/,/g, '');
  if (!t) return null;
  const n = Number.parseFloat(t);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

export type WithdrawToAlipayDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 当前可提现余额（元） */
  availableYuan: number;
  /** 已绑定的支付宝账号脱敏展示 */
  alipayMask: string;
  /** 单笔最低提现（元），默认 50 */
  minWithdrawYuan?: number;
  /** 演示：手续费（元），从提现金额中扣减展示 */
  feeYuan?: number;
  /** 提交成功后的回调（演示环境无真实打款） */
  onSubmitted?: (amountYuan: number) => void;
};

export function WithdrawToAlipayDialog({
  open,
  onOpenChange,
  availableYuan,
  alipayMask,
  minWithdrawYuan = 50,
  feeYuan = 0,
  onSubmitted,
}: WithdrawToAlipayDialogProps) {
  const formId = useId();
  const [amountStr, setAmountStr] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmountStr(formatYuan(availableYuan));
    setConfirmed(false);
    setError(null);
    setSubmitting(false);
  }, [open, availableYuan]);

  const parsedAmount = useMemo(() => parseAmountInput(amountStr), [amountStr]);
  const receiveYuan = useMemo(() => {
    if (parsedAmount == null) return null;
    return Math.max(0, Math.round((parsedAmount - feeYuan) * 100) / 100);
  }, [parsedAmount, feeYuan]);

  const setQuickAmount = useCallback(
    (mode: 'all' | 'half') => {
      if (mode === 'all') setAmountStr(formatYuan(availableYuan));
      else setAmountStr(formatYuan(Math.round((availableYuan / 2) * 100) / 100));
      setError(null);
    },
    [availableYuan],
  );

  const handleSubmit = useCallback(async () => {
    setError(null);
    if (!confirmed) {
      setError('请勾选确认收款支付宝账户无误后再提交。');
      return;
    }
    const amt = parseAmountInput(amountStr);
    if (amt == null) {
      setError('请输入有效的提现金额。');
      return;
    }
    if (amt < minWithdrawYuan) {
      setError(`单笔提现不得低于 ¥${minWithdrawYuan.toLocaleString('zh-CN')}。`);
      return;
    }
    if (amt > availableYuan + 1e-6) {
      setError('提现金额不能超过可提现余额。');
      return;
    }
    setSubmitting(true);
    try {
      await new Promise((r) => window.setTimeout(r, 900));
      onSubmitted?.(amt);
      onOpenChange(false);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('openworld:toast', {
            detail: {
              title: `已提交 ¥${formatYuan(amt)} 提现申请（支付宝 ${alipayMask}）`,
            },
          }),
        );
      }
    } finally {
      setSubmitting(false);
    }
  }, [amountStr, availableYuan, alipayMask, confirmed, minWithdrawYuan, onOpenChange, onSubmitted]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md gap-0 overflow-hidden p-0 sm:max-w-md">
        <div className="border-b border-border bg-muted/40 px-6 py-5">
          <DialogHeader className="gap-3 space-y-0">
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-xl bg-[#1677FF]/15 text-[#1677FF] ring-1 ring-[#1677FF]/25">
                <Smartphone className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <DialogTitle className="text-base sm:text-lg">提现至支付宝</DialogTitle>
                <DialogDescription className="mt-1.5 text-xs leading-relaxed sm:text-[13px]">
                  资金将原路汇入已实名认证的支付宝账户。到账时间一般为 T+1～T+7 工作日，以支付宝与银行处理为准。
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div className="rounded-xl border border-border/80 bg-muted/25 px-4 py-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">到账账户</p>
            <p className="mt-1 text-sm font-semibold text-foreground">支付宝 · {alipayMask}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">当前结算通道仅支持支付宝；如需更换请先在下方「收款账户」中管理绑定。</p>
          </div>

          <div>
            <label htmlFor={formId} className="text-xs font-medium text-muted-foreground">
              提现金额（CNY）
            </label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <input
                id={formId}
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={amountStr}
                onChange={(e) => {
                  setAmountStr(e.target.value);
                  setError(null);
                }}
                className="min-w-0 flex-1 rounded-lg border border-input bg-background px-3 py-2.5 font-mono text-lg tabular-nums text-foreground outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="0.00"
              />
              <div className="flex gap-1.5">
                <Button type="button" variant="secondary" size="sm" className="shrink-0" onClick={() => setQuickAmount('half')}>
                  50%
                </Button>
                <Button type="button" variant="secondary" size="sm" className="shrink-0" onClick={() => setQuickAmount('all')}>
                  全部
                </Button>
              </div>
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              可提现余额 <span className="font-mono font-medium text-foreground">¥{formatYuan(availableYuan)}</span>
              {' · '}
              最低 ¥{minWithdrawYuan.toLocaleString('zh-CN')}
            </p>
          </div>

          <div className="rounded-xl border border-dashed border-border bg-background/80 px-4 py-3 text-sm">
            <dl className="grid gap-2">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">提现金额</dt>
                <dd className="font-mono font-medium tabular-nums text-foreground">
                  {parsedAmount != null ? `¥${formatYuan(parsedAmount)}` : '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">手续费</dt>
                <dd className="font-mono tabular-nums text-muted-foreground">¥{formatYuan(feeYuan)}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-border/60 pt-2">
                <dt className="font-medium text-foreground">预计实际到账</dt>
                <dd className="font-mono text-base font-semibold tabular-nums text-primary">
                  {receiveYuan != null ? `¥${formatYuan(receiveYuan)}` : '—'}
                </dd>
              </div>
            </dl>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border/60 bg-muted/15 px-3 py-3">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => {
                setConfirmed(e.target.checked);
                setError(null);
              }}
              className="mt-0.5 size-4 shrink-0 rounded border-input accent-primary"
            />
            <span className="text-[13px] leading-snug text-foreground/90">
              我已核对：提现金额与支付宝账户无误，并同意平台按《资金结算说明》处理本次提现（含反洗钱与风控抽查）。
            </span>
          </label>

          {error ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[13px] text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter className="border-t border-border bg-muted/20 px-6 py-4 sm:justify-between">
          <Button type="button" variant="ghost" className="text-muted-foreground" onClick={() => onOpenChange(false)}>
            取消
          </Button>
          <Button
            type="button"
            disabled={submitting}
            className={cn('min-w-[8rem] gap-2')}
            onClick={() => void handleSubmit()}
          >
            {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            确认提现
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
