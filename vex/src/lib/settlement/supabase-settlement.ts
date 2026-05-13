import type {SettlementLedgerRow} from '@/components/ui/settlement-ledger-table';
import {getSupabaseBrowserClient} from '@/lib/supabase/client';

const RPC_TIMEOUT_MS = 14_000;

export type OpenworldSettlementSnapshot = {
  withdrawableYuan: number;
  escrowYuan: number;
  monthIncomeYuan: number;
  prevMonthIncomeYuan: number;
  ledger: SettlementLedgerRow[];
};

type RpcPayload = {
  withdrawable_yuan?: unknown;
  escrow_yuan?: unknown;
  month_income_yuan?: unknown;
  prev_month_income_yuan?: unknown;
  ledger?: unknown;
};

function num(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number.parseFloat(v);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function parseLedgerRow(raw: unknown): SettlementLedgerRow | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const id = typeof o.id === 'string' ? o.id : '';
  const flowType = o.flowType;
  const occurredAt = typeof o.occurredAt === 'string' ? o.occurredAt : '';
  const natureTitle = typeof o.natureTitle === 'string' ? o.natureTitle : '';
  const natureSub = typeof o.natureSub === 'string' ? o.natureSub : '';
  const taskId = typeof o.taskId === 'string' ? o.taskId : '';
  const taskTitle = typeof o.taskTitle === 'string' ? o.taskTitle : '';
  const status = o.status;
  const amountCents = typeof o.amountCents === 'number' ? o.amountCents : Number(o.amountCents);
  const currency = typeof o.currency === 'string' ? o.currency : 'CNY';
  if (!id || !occurredAt) return null;
  if (flowType !== 'income' && flowType !== 'withdraw' && flowType !== 'escrow') return null;
  if (
    status !== 'settled' &&
    status !== 'escrowing' &&
    status !== 'processing' &&
    status !== 'completed'
  ) {
    return null;
  }
  if (!Number.isFinite(amountCents)) return null;
  return {
    id,
    flowType,
    occurredAt,
    natureTitle,
    natureSub,
    taskId,
    taskTitle,
    status,
    amountCents,
    currency,
  };
}

/**
 * 资金结算页：从 Supabase RPC 拉取当前登录用户（接单方）聚合数据，不读 localStorage / 前端演示常量。
 */
export async function fetchOpenworldSettlementSnapshot(): Promise<
  {ok: true; snapshot: OpenworldSettlementSnapshot} | {ok: false; error: string}
> {
  try {
    const supabase = getSupabaseBrowserClient();
    const timeout = new Promise<{data: null; error: {message: string}}>((resolve) => {
      setTimeout(
        () =>
          resolve({
            data: null,
            error: {message: '结算数据请求超时，请检查网络或稍后重试'},
          }),
        RPC_TIMEOUT_MS,
      );
    });
    const {data, error} = await Promise.race([
      supabase.rpc('openworld_settlement_snapshot'),
      timeout,
    ]);
    if (error) return {ok: false, error: error.message};
    const raw = data as RpcPayload | null;
    if (!raw || typeof raw !== 'object') {
      return {
        ok: true,
        snapshot: {
          withdrawableYuan: 0,
          escrowYuan: 0,
          monthIncomeYuan: 0,
          prevMonthIncomeYuan: 0,
          ledger: [],
        },
      };
    }
    const ledgerIn = Array.isArray(raw.ledger) ? raw.ledger : [];
    const ledger: SettlementLedgerRow[] = [];
    for (const row of ledgerIn) {
      const parsed = parseLedgerRow(row);
      if (parsed) ledger.push(parsed);
    }
    ledger.sort((a, b) => (a.occurredAt < b.occurredAt ? 1 : a.occurredAt > b.occurredAt ? -1 : 0));
    return {
      ok: true,
      snapshot: {
        withdrawableYuan: num(raw.withdrawable_yuan),
        escrowYuan: num(raw.escrow_yuan),
        monthIncomeYuan: num(raw.month_income_yuan),
        prevMonthIncomeYuan: num(raw.prev_month_income_yuan),
        ledger,
      },
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : '加载失败';
    return {ok: false, error: msg};
  }
}
