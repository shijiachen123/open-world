'use client';

import Link from 'next/link';
import {useParams} from 'next/navigation';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {ArrowLeft, ChevronsRight, ExternalLink, Loader2} from 'lucide-react';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {
  fetchAgentTaskRowById,
  rpcAgentTaskAdminAdvanceWorkflowPhase,
  rpcAgentTaskAdminSetPhaseSchedule,
  rpcAgentTaskAdminSetStatus,
  type AgentTaskRow,
} from '@/lib/agent-tasks/supabase-tasks';
import {phaseMilestoneRows} from '@/lib/taskPhaseSchedule';
import {cn} from '@/lib/utils';
import type {TaskStatus, TaskType} from '@/types/openworld';

const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  pending_claim: '待领取',
  in_progress: '进行中',
  pending_review: '待验收',
  pending_settlement: '待结算',
  completed: '已完成',
  cancelled: '已取消',
};

const TASK_STATUSES: TaskStatus[] = [
  'pending_claim',
  'in_progress',
  'pending_review',
  'pending_settlement',
  'completed',
  'cancelled',
];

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

function pushToast(title: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('openworld:toast', {detail: {title}}));
}

/** 与「一键推进」按钮对应的说明文案 */
function advanceWorkflowMeta(status: TaskStatus): {title: string; detail: string; nextLabel: string} | null {
  switch (status) {
    case 'pending_claim':
      return {
        title: '当前阶段：招募期（待领取）',
        detail:
          '将直接进入开发期：流程状态变为「进行中」，并自动写入开发起点时间（若尚无）。不要求已有接单者。',
        nextLabel: '进入开发期',
      };
    case 'in_progress':
      return {
        title: '当前阶段：开发期（进行中）',
        detail: '将进入验收期：流程状态变为「待验收」。',
        nextLabel: '进入验收期',
      };
    case 'pending_review':
      return {
        title: '当前阶段：验收期（待验收）',
        detail: '验收通过后将进入「待结算」，而非直接完成。',
        nextLabel: '进入待结算',
      };
    case 'pending_settlement':
      return {
        title: '当前阶段：结算期（待结算）',
        detail: '将标记赏金已结算：流程状态变为「已完成」，并写入 settled_at（若尚无）。',
        nextLabel: '标记为已完成',
      };
    default:
      return null;
  }
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type IpEditMode = 'leave' | 'set' | 'clear';

function defaultDay(v: number | null | undefined, fallback: number): number {
  return typeof v === 'number' && v > 0 ? v : fallback;
}

export default function ConsoleTaskDetailPage() {
  const params = useParams();
  const taskId = typeof params.taskId === 'string' ? params.taskId : '';

  const [row, setRow] = useState<AgentTaskRow | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [draftRecruit, setDraftRecruit] = useState('');
  const [draftDev, setDraftDev] = useState('');
  const [draftAccept, setDraftAccept] = useState('');
  const [ipMode, setIpMode] = useState<IpEditMode>('leave');
  const [draftIpLocal, setDraftIpLocal] = useState('');
  const [savingPhase, setSavingPhase] = useState(false);

  const [draftStatus, setDraftStatus] = useState<TaskStatus | ''>('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingAdvance, setSavingAdvance] = useState(false);

  const load = useCallback(async () => {
    if (!taskId) {
      setLoading(false);
      setLoadError('无效的任务 ID');
      return;
    }
    setLoading(true);
    setLoadError(null);
    const {row: r, error} = await fetchAgentTaskRowById(taskId);
    setLoading(false);
    if (error) {
      setRow(null);
      setLoadError(error);
      return;
    }
    if (!r) {
      setRow(null);
      setLoadError('未找到该任务。');
      return;
    }
    setRow(r);
    setDraftRecruit(String(defaultDay(r.recruit_days, 7)));
    setDraftDev(String(defaultDay(r.dev_days, 7)));
    setDraftAccept(String(defaultDay(r.accept_days, 7)));
    setIpMode('leave');
    setDraftIpLocal(toDatetimeLocalValue(r.in_progress_at));
    setDraftStatus(r.status as TaskStatus);
  }, [taskId]);

  useEffect(() => {
    void load();
  }, [load]);

  const parsedSchedule = useMemo(() => {
    const r = Number.parseInt(draftRecruit, 10);
    const d = Number.parseInt(draftDev, 10);
    const a = Number.parseInt(draftAccept, 10);
    if (![r, d, a].every((n) => Number.isFinite(n) && n > 0)) return null;
    return {recruitDays: r, devDays: d, acceptDays: a};
  }, [draftRecruit, draftDev, draftAccept]);

  const previewInProgressIso = useMemo(() => {
    if (!row) return null;
    if (ipMode === 'clear') return null;
    if (ipMode === 'set' && draftIpLocal.trim()) {
      const t = new Date(draftIpLocal).getTime();
      if (!Number.isFinite(t)) return row.in_progress_at ?? null;
      return new Date(draftIpLocal).toISOString();
    }
    return row.in_progress_at ?? null;
  }, [row, ipMode, draftIpLocal]);

  const previewRows = useMemo(() => {
    if (!row || !parsedSchedule) return [];
    return phaseMilestoneRows(row.created_at, parsedSchedule, previewInProgressIso);
  }, [row, parsedSchedule, previewInProgressIso]);

  const phaseDirty = useMemo(() => {
    if (!row) return false;
    const r = Number.parseInt(draftRecruit, 10);
    const d = Number.parseInt(draftDev, 10);
    const a = Number.parseInt(draftAccept, 10);
    if (![r, d, a].every((n) => Number.isFinite(n) && n > 0)) return true;
    const stored = (v: number | null | undefined) => (typeof v === 'number' && v > 0 ? v : -1);
    const sameDays =
      r === stored(row.recruit_days) && d === stored(row.dev_days) && a === stored(row.accept_days);
    const sameIp = ipMode === 'leave';
    return !sameDays || !sameIp;
  }, [row, draftRecruit, draftDev, draftAccept, ipMode]);

  const statusDirty = useMemo(() => {
    if (!row || !draftStatus) return false;
    return draftStatus !== (row.status as TaskStatus);
  }, [row, draftStatus]);

  const onSavePhase = async () => {
    if (!taskId || !row) return;
    const r = Number.parseInt(draftRecruit, 10);
    const d = Number.parseInt(draftDev, 10);
    const a = Number.parseInt(draftAccept, 10);
    if (![r, d, a].every((n) => Number.isFinite(n) && n >= 1 && n <= 3660)) {
      pushToast('招募 / 开发 / 验收天数须为 1～3660 的整数');
      return;
    }
    let touchInProgressAt = false;
    let inProgressAt: string | null = null;
    if (ipMode === 'clear') {
      touchInProgressAt = true;
      inProgressAt = null;
    } else if (ipMode === 'set') {
      if (!draftIpLocal.trim()) {
        pushToast('请填写「开发起点」日期时间，或改选「不修改」');
        return;
      }
      const iso = new Date(draftIpLocal).toISOString();
      if (Number.isNaN(Date.parse(iso))) {
        pushToast('开发起点时间无效');
        return;
      }
      touchInProgressAt = true;
      inProgressAt = iso;
    }

    setSavingPhase(true);
    const res = await rpcAgentTaskAdminSetPhaseSchedule({
      taskId,
      recruitDays: r,
      devDays: d,
      acceptDays: a,
      touchInProgressAt,
      inProgressAt,
    });
    setSavingPhase(false);
    if (!res.ok) {
      pushToast(res.error ?? '保存失败');
      return;
    }
    pushToast('三阶段周期已保存');
    await load();
  };

  const onSaveStatus = async () => {
    if (!taskId || !row || !draftStatus || !statusDirty) return;
    setSavingStatus(true);
    const {ok, error} = await rpcAgentTaskAdminSetStatus(taskId, draftStatus);
    setSavingStatus(false);
    if (!ok) {
      pushToast(error ?? '保存失败');
      return;
    }
    pushToast('流程状态已更新');
    await load();
  };

  const onAdvancePhase = async () => {
    if (!taskId || !row) return;
    setSavingAdvance(true);
    const {ok, error, newStatus} = await rpcAgentTaskAdminAdvanceWorkflowPhase(taskId);
    setSavingAdvance(false);
    if (!ok) {
      pushToast(error ?? '推进失败');
      return;
    }
    const label = newStatus ? TASK_STATUS_LABEL[newStatus] ?? newStatus : '';
    pushToast(label ? `已进入：${label}` : '阶段已推进');
    await load();
  };

  const advanceMeta = useMemo(() => {
    if (!row) return null;
    return advanceWorkflowMeta(row.status as TaskStatus);
  }, [row]);

  const currentStatus = row?.status as TaskStatus | undefined;

  if (!taskId) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <p className="text-sm text-destructive">无效的任务 ID。</p>
        <Button asChild variant="outline" size="sm">
          <Link href="/console/tasks">返回列表</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="ghost" size="sm" className="gap-1.5 pl-0">
          <Link href="/console/tasks">
            <ArrowLeft size={16} aria-hidden />
            任务列表
          </Link>
        </Button>
      </div>

      {loading ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          加载任务…
        </p>
      ) : null}

      {loadError ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {loadError}
        </p>
      ) : null}

      {!loading && row ? (
        <>
          <div className="space-y-2 border-b border-border pb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{row.title}</h1>
            <p className="font-mono text-xs text-muted-foreground break-all">{row.id}</p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Badge variant="outline">{TASK_TYPE_LABEL[row.type as TaskType] ?? row.type}</Badge>
              <Badge variant={statusVariant(row.status as TaskStatus)}>
                {TASK_STATUS_LABEL[row.status as TaskStatus] ?? row.status}
              </Badge>
              <Button asChild variant="outline" size="sm" className="h-7 gap-1.5 text-xs">
                <Link href={`/quest-hub?task=${encodeURIComponent(row.id)}`} target="_blank" rel="noopener noreferrer">
                  <ExternalLink size={14} aria-hidden />
                  前台任务详情
                </Link>
              </Button>
            </div>
          </div>

          {advanceMeta ? (
            <section className="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <h2 className="text-sm font-semibold text-foreground">快速推进流程阶段</h2>
                  <p className="text-xs font-medium text-primary">{advanceMeta.title}</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">{advanceMeta.detail}</p>
                </div>
                <Button
                  type="button"
                  disabled={savingAdvance || savingPhase || savingStatus}
                  onClick={() => void onAdvancePhase()}
                  className="shrink-0 gap-2 sm:mt-0"
                >
                  {savingAdvance ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : (
                    <ChevronsRight className="size-4" aria-hidden />
                  )}
                  {advanceMeta.nextLabel}
                </Button>
              </div>
            </section>
          ) : (
            <section className="rounded-xl border border-border bg-muted/20 px-4 py-3 text-xs text-muted-foreground">
              当前流程状态为「{row ? TASK_STATUS_LABEL[row.status as TaskStatus] ?? row.status : ''}
              」，已无「下一阶段」可一键推进；若需回退请用下方「流程状态」手动选择。
            </section>
          )}

          <section className="space-y-4 rounded-xl border border-border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground">三阶段时间：招募期 · 开发期 · 验收期</h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              与任务详情里的阶段条一致：以任务创建时间为<strong>招募起点</strong>，用{' '}
              <span className="font-mono">recruit_days / dev_days / accept_days</span> 约定各阶段<strong>长度（天）</strong>。
              <strong>开发起点</strong>对应 <span className="font-mono">in_progress_at</span>：进入开发后用于截断招募、顺延开发/验收截止；可手工修正或清空。
            </p>

            <div className="rounded-lg border border-dashed border-border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">招募起点（只读）</span>：任务创建时间{' '}
              <span className="tabular-nums">
                {new Date(row.created_at).toLocaleString('zh-CN', {dateStyle: 'short', timeStyle: 'short'})}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">招募期（天）</span>
                <input
                  type="number"
                  min={1}
                  max={3660}
                  value={draftRecruit}
                  onChange={(e) => setDraftRecruit(e.target.value)}
                  className={cn(
                    'h-10 w-full rounded-lg border border-input bg-background px-3 text-sm tabular-nums',
                    'ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  )}
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">开发期（天）</span>
                <input
                  type="number"
                  min={1}
                  max={3660}
                  value={draftDev}
                  onChange={(e) => setDraftDev(e.target.value)}
                  className={cn(
                    'h-10 w-full rounded-lg border border-input bg-background px-3 text-sm tabular-nums',
                    'ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  )}
                />
              </label>
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">验收期（天）</span>
                <input
                  type="number"
                  min={1}
                  max={3660}
                  value={draftAccept}
                  onChange={(e) => setDraftAccept(e.target.value)}
                  className={cn(
                    'h-10 w-full rounded-lg border border-input bg-background px-3 text-sm tabular-nums',
                    'ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  )}
                />
              </label>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-xs font-medium text-muted-foreground">开发起点（in_progress_at）</legend>
              <div className="flex flex-col gap-2 text-sm">
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="radio" name="ipm" checked={ipMode === 'leave'} onChange={() => setIpMode('leave')} />
                  不修改（保持当前库值）
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="radio" name="ipm" checked={ipMode === 'set'} onChange={() => setIpMode('set')} />
                  指定为下方时间（本地时区）
                </label>
                <input
                  type="datetime-local"
                  disabled={ipMode !== 'set'}
                  value={draftIpLocal}
                  onChange={(e) => setDraftIpLocal(e.target.value)}
                  className={cn(
                    'h-10 max-w-md rounded-lg border border-input bg-background px-3 text-sm',
                    ipMode !== 'set' && 'opacity-50',
                    'ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  )}
                />
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="radio" name="ipm" checked={ipMode === 'clear'} onChange={() => setIpMode('clear')} />
                  清空（不再记录提前进入开发的时刻；阶段条按「满招募天」推算）
                </label>
              </div>
            </fieldset>

            {previewRows.length === 3 ? (
              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full min-w-[420px] text-left text-xs">
                  <thead className="border-b border-border bg-muted/40 text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">阶段</th>
                      <th className="px-3 py-2 font-medium">约定天数</th>
                      <th className="px-3 py-2 font-medium">阶段截止（预览）</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((pr) => (
                      <tr key={pr.phase} className="border-b border-border/60 last:border-0">
                        <td className="px-3 py-2 font-medium text-foreground">{pr.phase}</td>
                        <td className="px-3 py-2 tabular-nums text-muted-foreground">{pr.days} 天</td>
                        <td className="px-3 py-2 tabular-nums text-foreground">{pr.phaseEndCn}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="border-t border-border bg-muted/20 px-3 py-2 text-[11px] text-muted-foreground">
                  上表为根据当前表单推算的示意；保存后前台任务详情与招募门禁 RPC 将使用新配置。
                </p>
              </div>
            ) : (
              <p className="text-xs text-amber-700 dark:text-amber-300">请填写合法的天数以便预览阶段截止。</p>
            )}

            <Button
              type="button"
              disabled={!phaseDirty || savingPhase}
              onClick={() => void onSavePhase()}
              className="w-full sm:w-auto"
            >
              {savingPhase ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
                  保存中…
                </>
              ) : (
                '保存三阶段配置'
              )}
            </Button>
          </section>

          <section className="space-y-4 rounded-xl border border-border bg-muted/10 p-5">
            <h2 className="text-sm font-semibold text-foreground">流程状态（与阶段日历独立）</h2>
            <p className="text-xs leading-relaxed text-muted-foreground">
              对应 <span className="font-mono">agent_tasks.status</span>（待领取 / 进行中 / 待验收等），控制领取、交付、验收等业务流。改回「待领取」仍会清空接单者与{' '}
              <span className="font-mono">in_progress_at</span>，与阶段表单分开保存。
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="block min-w-[12rem] flex-1 space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">目标状态</span>
                <select
                  className={cn(
                    'h-10 w-full rounded-lg border border-input bg-background px-3 text-sm',
                    'ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  )}
                  value={draftStatus}
                  onChange={(e) => setDraftStatus(e.target.value as TaskStatus)}
                >
                  {TASK_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {TASK_STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                type="button"
                variant="secondary"
                disabled={!statusDirty || savingStatus}
                onClick={() => void onSaveStatus()}
                className="shrink-0"
              >
                {savingStatus ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
                    保存中…
                  </>
                ) : (
                  '保存流程状态'
                )}
              </Button>
            </div>
            {draftStatus === 'pending_claim' && currentStatus && currentStatus !== 'pending_claim' ? (
              <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-950 dark:text-amber-100">
                保存后将移除当前接单者与开发起点时间；若只想改阶段天数，请用上方「保存三阶段配置」。
              </p>
            ) : null}
          </section>

          <section className="space-y-3 text-sm">
            <h2 className="text-sm font-semibold text-foreground">库内快照</h2>
            <dl className="grid gap-3 rounded-xl border border-border bg-muted/20 p-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">发布者 UID</dt>
                <dd className="mt-0.5 break-all font-mono text-xs">{row.publisher_id}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">领取者 UID</dt>
                <dd className="mt-0.5 break-all font-mono text-xs">{row.assignee_id ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">整体交付截止</dt>
                <dd className="mt-0.5">{row.deadline}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">行更新时间</dt>
                <dd className="mt-0.5 tabular-nums text-muted-foreground">
                  {new Date(row.updated_at).toLocaleString('zh-CN', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted-foreground">当前 in_progress_at</dt>
                <dd className="mt-0.5 font-mono text-xs text-muted-foreground">
                  {row.in_progress_at
                    ? new Date(row.in_progress_at).toLocaleString('zh-CN', {
                        dateStyle: 'short',
                        timeStyle: 'medium',
                      })
                    : '—'}
                </dd>
              </div>
            </dl>
          </section>
        </>
      ) : null}
    </div>
  );
}
