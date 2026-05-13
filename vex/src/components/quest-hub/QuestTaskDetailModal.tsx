'use client';

import {useCallback, useEffect, useState, Fragment} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {AlertTriangle, Check, FileText, X} from 'lucide-react';
import {sanitizeQuestTaskDescriptionForDisplay} from '@/lib/agent-task-references/reference-display';
import {getAgentTaskReferenceSignedUrlForTask} from '@/lib/agent-task-references/storage-client';
import {fetchAgentTaskBids} from '@/lib/agent-tasks/supabase-tasks';
import {
  formatRecruitPlannedEndCn,
  formatTaskDeadlineCn,
  isRecruitPlannedPeriodEnded,
  phaseMilestoneRows,
  resolveTaskPhaseSchedule,
  shouldConfirmEarlyBidAccept,
} from '@/lib/taskPhaseSchedule';
import {formatTaskBounty} from '@/lib/fiatDisplay';
import {
  AGENT_TASK_BID_STATUS_CELL_CLASS,
  AGENT_TASK_BID_STATUS_LABEL,
  TASK_STATUS_LABEL,
  TASK_TYPE_LABEL,
  taskStatusFlowCellClass,
} from '@/lib/labels';
import {cn} from '@/lib/utils';
import type {QuestTask, QuestTaskBid, TaskStatus} from '@/types/openworld';
import {QuestTaskReferenceAttachments} from '@/components/quest-hub/QuestTaskReferenceAttachments';
import {QuestTaskWorkflowPanel} from '@/components/quest-hub/QuestTaskWorkflowPanel';
import {useOpenWorld} from '@/context/OpenWorldContext';

type Props = {
  task: QuestTask | null;
  open: boolean;
  onClose: () => void;
  canClaim: boolean;
  onClaim: (taskId: string) => Promise<boolean>;
  /** 若提供，则「领取任务」先打开投标抽屉，由上层处理；否则仍直接调用 onClaim */
  onBeginClaimBid?: (task: QuestTask) => void;
};

function formatDetailDateTime(iso?: string): string {
  if (!iso) return '—';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '—';
  try {
    return new Date(t).toLocaleString('zh-CN', {
      dateStyle: 'short',
      timeStyle: 'short',
    });
  } catch {
    return '—';
  }
}

/** 与任务状态大致对齐：招募 → 开发 → 验收（用于步骤条高亮） */
function phaseStepVisualState(
  status: TaskStatus,
  stepIndex: number,
): 'done' | 'current' | 'upcoming' | 'muted' {
  if (status === 'cancelled') return 'muted';
  if (status === 'completed') return 'done';
  const active =
    status === 'pending_claim'
      ? 0
      : status === 'in_progress'
        ? 1
        : status === 'pending_review' || status === 'pending_settlement'
          ? 2
          : 0;
  if (stepIndex < active) return 'done';
  if (stepIndex === active) return 'current';
  return 'upcoming';
}

function PhaseTimelineStep({
  row,
  stepIndex,
  taskStatus,
}: {
  row: {phase: string; days: number; phaseEndCn: string};
  stepIndex: number;
  taskStatus: TaskStatus;
}) {
  const v = phaseStepVisualState(taskStatus, stepIndex);
  const circle = cn(
    'flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors',
    v === 'done' &&
      'border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/20',
    v === 'current' &&
      'border-primary bg-background text-primary ring-4 ring-primary/15 ring-offset-2 ring-offset-background',
    v === 'upcoming' && 'border-border bg-muted/50 text-muted-foreground',
    v === 'muted' && 'border-border/60 bg-muted/30 text-muted-foreground/70',
  );

  return (
    <div className="flex min-w-0 max-w-[9rem] flex-1 flex-col items-center text-center sm:max-w-none">
      <div className={circle}>
        {v === 'done' ? <Check className="size-4 stroke-[2.5]" aria-hidden /> : stepIndex + 1}
      </div>
      <div className="mt-3 min-w-0 px-0.5">
        <div className="text-[13px] font-semibold tracking-tight text-foreground">{row.phase}</div>
        <div className="mt-1 text-[11px] tabular-nums text-muted-foreground">约定 {row.days} 天</div>
        <div className="mt-1.5 text-[12px] font-medium tabular-nums leading-snug text-foreground">
          至 {row.phaseEndCn}
        </div>
      </div>
    </div>
  );
}

export function QuestTaskDetailModal({task, open, onClose, canClaim, onClaim, onBeginClaimBid}: Props) {
  const {
    acceptAgentTaskBid,
    rejectAgentTaskBid,
    authReady,
    sessionUid,
    role,
    refreshTasks,
    submitTaskForReviewQuick,
    requesterResolveTaskReview,
    requesterCompleteSettlement,
  } = useOpenWorld();
  const [bids, setBids] = useState<QuestTaskBid[]>([]);
  const [bidsLoading, setBidsLoading] = useState(false);
  const [bidBusyId, setBidBusyId] = useState<string | null>(null);
  /** 投标表格「详情」子弹窗 */
  const [bidDetail, setBidDetail] = useState<QuestTaskBid | null>(null);
  /** 招募尚未结束且距结束仍 >2 天时，「同意」先进入二次确认 */
  const [earlyAcceptBidId, setEarlyAcceptBidId] = useState<string | null>(null);
  /** 定时重算是否需「提前同意」确认（跨 2 天阈值时更新） */
  const [recruitGateTick, setRecruitGateTick] = useState(0);

  useEffect(() => {
    if (!open) {
      setBidDetail(null);
      setEarlyAcceptBidId(null);
    }
  }, [open]);

  const taskId = task?.id;
  const isPublisherViewer = task?.viewerRelation === 'published';
  useEffect(() => {
    if (!open || !taskId || !isPublisherViewer) {
      setBids([]);
      setBidsLoading(false);
      return;
    }
    let cancelled = false;
    setBidsLoading(true);
    void fetchAgentTaskBids(taskId).then((res) => {
      if (cancelled) return;
      setBidsLoading(false);
      if (res.error) setBids([]);
      else setBids(res.bids);
    });
    return () => {
      cancelled = true;
    };
    /** 含 viewerHasPendingBid：发单人视角下，开发者投标后需刷新列表 */
  }, [open, taskId, isPublisherViewer, task?.status, task?.assigneeId, task?.viewerHasPendingBid]);

  useEffect(() => {
    if (!open || !task || task.viewerRelation !== 'published') return undefined;
    const schedule = resolveTaskPhaseSchedule(task);
    if (!schedule || isRecruitPlannedPeriodEnded(task.createdAt, schedule)) return undefined;
    const id = window.setInterval(() => {
      setRecruitGateTick((n) => n + 1);
    }, 15_000);
    return () => window.clearInterval(id);
  }, [open, task]);

  const openProposalDownload = useCallback(
    async (path: string) => {
      if (!taskId) return;
      const {url, error} = await getAgentTaskReferenceSignedUrlForTask(taskId, path);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      else if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('openworld:toast', {detail: {title: error ?? '无法生成下载链接'}}),
        );
      }
    },
    [taskId],
  );

  const handleAcceptBid = useCallback(
    async (bidId: string) => {
      setBidBusyId(bidId);
      const {ok, error} = await acceptAgentTaskBid(bidId);
      setBidBusyId(null);
      if (!ok) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('openworld:toast', {detail: {title: error ?? '操作失败'}}));
        }
        return;
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('openworld:toast', {detail: {title: '已同意该投标（已中标）'}}));
      }
      if (taskId) {
        const res = await fetchAgentTaskBids(taskId);
        if (!res.error) setBids(res.bids);
      }
    },
    [acceptAgentTaskBid, taskId],
  );

  const beginAcceptBid = useCallback(
    (bidId: string) => {
      if (!task) return;
      const schedule = resolveTaskPhaseSchedule(task);
      if (schedule && shouldConfirmEarlyBidAccept(task.createdAt, schedule)) {
        setEarlyAcceptBidId(bidId);
        return;
      }
      void handleAcceptBid(bidId);
    },
    [task, handleAcceptBid],
  );

  const confirmEarlyAcceptBid = useCallback(() => {
    if (!earlyAcceptBidId) return;
    const id = earlyAcceptBidId;
    setEarlyAcceptBidId(null);
    void handleAcceptBid(id);
  }, [earlyAcceptBidId, handleAcceptBid]);

  const handleRejectBid = useCallback(
    async (bidId: string) => {
      setBidBusyId(bidId);
      const {ok, error} = await rejectAgentTaskBid(bidId);
      setBidBusyId(null);
      if (!ok) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('openworld:toast', {detail: {title: error ?? '操作失败'}}));
        }
        return;
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('openworld:toast', {detail: {title: '已拒绝该投标'}}));
      }
      if (taskId) {
        const res = await fetchAgentTaskBids(taskId);
        if (!res.error) setBids(res.bids);
      }
    },
    [rejectAgentTaskBid, taskId],
  );

  if (!open || !task) return null;

  const phaseSchedule = resolveTaskPhaseSchedule(task);
  void recruitGateTick;

  const isPublisher = task.viewerRelation === 'published';
  const showBidActions = task.status === 'pending_claim' && isPublisher;
  /**
   * 当前发单人可见的投标里若已有一条「该接单者 + 已同意」，则不再单独插接单行（避免重复）。
   */
  const showAssigneeSummaryRow =
    Boolean(task.assigneeId) &&
    !bids.some((b) => b.bidderId === task.assigneeId && b.status === 'accepted');

  const showClaimTaskCta =
    task.status === 'pending_claim' &&
    canClaim &&
    !task.viewerHasPendingBid &&
    task.viewerRelation !== 'published';

  const bountyDisplay =
    task.type === 'hackathon' && task.hackathonPrizePool
      ? `${formatTaskBounty(task.hackathonPrizePool, task.bountyCurrency)}（池）`
      : formatTaskBounty(task.bountyAmount, task.bountyCurrency);

  const tags = [TASK_TYPE_LABEL[task.type], ...task.tags];
  const descriptionDisplay = sanitizeQuestTaskDescriptionForDisplay(task.description);
  const phaseRows = phaseSchedule ? phaseMilestoneRows(task.createdAt, phaseSchedule, task.inProgressAt) : [];

  return (
    <>
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[210] bg-background/70 backdrop-blur-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-[211] flex max-h-[min(90vh,960px)] w-[min(100vw-1.5rem,960px)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-border bg-card shadow-xl outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
          onPointerDownOutside={() => onClose()}
        >
          <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 pb-4 pt-5">
            <div className="min-w-0 space-y-1">
              <Dialog.Title className="text-lg font-semibold leading-snug tracking-tight text-foreground">
                {task.title}
              </Dialog.Title>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-lg bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  {TASK_STATUS_LABEL[task.status]}
                </span>
                {task.bountyLocked ? (
                  <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    赏金已锁定
                  </span>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              aria-label="关闭"
              className="shrink-0 rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </header>

          <Dialog.Description asChild>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-sm [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="space-y-5">
                <section className="space-y-1.5">
                  <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">任务说明</h3>
                  <p className="whitespace-pre-wrap leading-relaxed text-foreground">{descriptionDisplay}</p>
                </section>

                <section className="space-y-1.5">
                  <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">交付标准</h3>
                  <p className="whitespace-pre-wrap leading-relaxed text-foreground">{task.acceptanceCriteria}</p>
                </section>

                <dl className="grid gap-3 rounded-xl border border-border bg-muted/30 p-4 text-[13px] sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <dt className="text-muted-foreground">整体交付截止</dt>
                    <dd className="mt-0.5 font-medium text-foreground">
                      {formatTaskDeadlineCn(task.deadline)}
                      <span className="ml-2 font-normal tabular-nums text-muted-foreground">({task.deadline})</span>
                    </dd>
                  </div>
                  {phaseSchedule ? (
                    <div className="sm:col-span-2 space-y-2 rounded-lg border border-border/80 bg-background/60 px-3 py-3">
                      <dt className="text-muted-foreground">三阶段周期</dt>
                      <dd className="mt-0 space-y-2">
                        {phaseRows.length === 3 ? (
                          <>
                            <p className="text-[11px] leading-relaxed text-muted-foreground">
                              默认自任务发布时间按招募、开发、验收天数推算各阶段截止日。发单人可在计划招募结束前同意中标；若距招募结束仍超过约 2
                              天，系统会先弹出提醒以便确认。若在招募期未满时已领取任务或同意中标，「招募」按实际进入开发的时间截断，开发 /
                              验收依次顺延；步骤颜色仍与当前任务状态大致对应。
                            </p>
                            {/* sm+：横向步骤条 */}
                            <div
                              className="mt-4 hidden items-start justify-center gap-0 sm:flex"
                              aria-label="三阶段时间线"
                            >
                              {phaseRows.map((row, i) => (
                                <Fragment key={row.phase}>
                                  {i > 0 ? (
                                    <div
                                      className={cn(
                                        'mt-[18px] h-0.5 min-w-[10px] flex-1 max-w-[3.5rem] shrink rounded-full',
                                        phaseStepVisualState(task.status, i - 1) === 'done'
                                          ? 'bg-primary/45'
                                          : 'bg-border',
                                      )}
                                      aria-hidden
                                    />
                                  ) : null}
                                  <PhaseTimelineStep row={row} stepIndex={i} taskStatus={task.status} />
                                </Fragment>
                              ))}
                            </div>
                            {/* 小屏：纵向时间线 */}
                            <ul className="mt-4 space-y-0 border-l-2 border-border/80 pl-5 sm:hidden">
                              {phaseRows.map((row, i) => {
                                const v = phaseStepVisualState(task.status, i);
                                const dot = cn(
                                  'absolute -left-[calc(1.25rem+5px)] top-1.5 size-3 rounded-full border-2 bg-background',
                                  v === 'done' && 'border-primary bg-primary',
                                  v === 'current' && 'border-primary ring-2 ring-primary/25',
                                  v === 'upcoming' && 'border-muted-foreground/40',
                                  v === 'muted' && 'border-border',
                                );
                                return (
                                  <li key={row.phase} className="relative pb-6 last:pb-0">
                                    <span className={dot} aria-hidden />
                                    <div className="text-[13px] font-semibold text-foreground">{row.phase}</div>
                                    <div className="mt-1 text-[11px] tabular-nums text-muted-foreground">
                                      约定 {row.days} 天
                                    </div>
                                    <div className="mt-1 text-[12px] font-medium tabular-nums text-foreground">
                                      至 {row.phaseEndCn}
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          </>
                        ) : (
                          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-medium text-foreground">
                            <li>
                              招募 <span className="tabular-nums">{phaseSchedule.recruitDays}</span> 天
                            </li>
                            <li>
                              开发 <span className="tabular-nums">{phaseSchedule.devDays}</span> 天
                            </li>
                            <li>
                              验收 <span className="tabular-nums">{phaseSchedule.acceptDays}</span> 天
                            </li>
                          </ul>
                        )}
                        <p className="text-[11px] text-muted-foreground">
                          合计 {phaseSchedule.recruitDays + phaseSchedule.devDays + phaseSchedule.acceptDays} 天（招募{' '}
                          {phaseSchedule.recruitDays} · 开发 {phaseSchedule.devDays} · 验收 {phaseSchedule.acceptDays}
                          ）
                        </p>
                      </dd>
                    </div>
                  ) : null}
                  <div>
                    <dt className="text-muted-foreground">赏金 / 奖金池</dt>
                    <dd className="mt-0.5 font-medium text-foreground">{bountyDisplay}</dd>
                  </div>
                  {task.hackathonSponsor ? (
                    <div className="sm:col-span-2">
                      <dt className="text-muted-foreground">赞助商</dt>
                      <dd className="mt-0.5 text-foreground">{task.hackathonSponsor}</dd>
                    </div>
                  ) : null}
                </dl>

                {tags.length > 0 ? (
                  <section className="space-y-2">
                    <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">标签</h3>
                    <div className="flex flex-wrap gap-2">
                      {tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-lg bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </section>
                ) : null}

                {task.referenceAttachments && task.referenceAttachments.length > 0 ? (
                  <section className="space-y-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <FileText className="size-3.5" aria-hidden />
                      参考资料
                    </h3>
                    <QuestTaskReferenceAttachments taskId={task.id} items={task.referenceAttachments} />
                  </section>
                ) : null}

                <QuestTaskWorkflowPanel
                  task={task}
                  sessionUid={sessionUid}
                  role={role}
                  onRefreshTasks={refreshTasks}
                  submitTaskForReviewQuick={submitTaskForReviewQuick}
                  requesterResolveTaskReview={requesterResolveTaskReview}
                  requesterCompleteSettlement={requesterCompleteSettlement}
                />

                {isPublisher ? (
                <section className="space-y-3">
                  <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    投标 / 接单记录
                  </h3>
                  <div className="overflow-x-auto rounded-xl border border-border [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <table className="w-full min-w-[900px] border-collapse text-left text-[13px]">
                      <thead>
                        <tr className="border-b border-border bg-muted/50 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                          <th className="px-3 py-2.5 font-medium">序号</th>
                          <th className="px-3 py-2.5 font-medium">显示名</th>
                          <th className="px-3 py-2.5 font-medium">身份</th>
                          <th className="px-3 py-2.5 font-medium">Demo 链接</th>
                          <th className="px-3 py-2.5 font-medium">投标 / 任务状态</th>
                          <th className="px-3 py-2.5 font-medium">计划书</th>
                          <th
                            className="px-3 py-2.5 font-medium"
                            title="投标为提交/审核时间；接单行表示任务行更新时间。"
                          >
                            记录更新时间
                          </th>
                          <th className="whitespace-nowrap px-3 py-2.5 font-medium">操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bidsLoading ? (
                          <tr>
                            <td
                              colSpan={8}
                              className="px-3 py-8 text-center text-sm text-muted-foreground"
                            >
                              加载投标记录中…
                            </td>
                          </tr>
                        ) : bids.length === 0 && !showAssigneeSummaryRow ? (
                          <tr>
                            <td
                              colSpan={8}
                              className="px-3 py-8 text-center text-sm text-muted-foreground"
                            >
                              暂无投标或接单记录（任务仍为待领取或无人投递）。
                            </td>
                          </tr>
                        ) : (
                          <>
                            {bids.map((b, idx) => (
                              <tr key={b.id} className="border-b border-border/80 last:border-0">
                                <td className="px-3 py-2.5 tabular-nums text-foreground">{idx + 1}</td>
                                <td className="px-3 py-2.5 font-medium text-foreground">
                                  {b.bidderProfileDisplayName?.trim() ? (
                                    b.bidderProfileDisplayName.trim()
                                  ) : b.bidderDisplayName?.trim() ? (
                                    b.bidderDisplayName.trim()
                                  ) : (
                                    <span className="font-normal text-muted-foreground">—</span>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 text-foreground">投标开发者</td>
                                <td className="max-w-[10rem] px-3 py-2.5 text-foreground">
                                  {b.demoUrl?.trim() ? (
                                    <a
                                      href={b.demoUrl.trim()}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="block truncate text-primary underline-offset-2 hover:underline"
                                    >
                                      {b.demoUrl.trim()}
                                    </a>
                                  ) : (
                                    '—'
                                  )}
                                </td>
                                <td className={cn('px-3 py-2.5', AGENT_TASK_BID_STATUS_CELL_CLASS[b.status])}>
                                  {AGENT_TASK_BID_STATUS_LABEL[b.status] ?? b.status}
                                </td>
                                <td className="px-3 py-2.5">
                                  <button
                                    type="button"
                                    onClick={() => void openProposalDownload(b.proposalPath)}
                                    className="text-left text-sm font-medium text-primary underline-offset-2 hover:underline"
                                  >
                                    下载
                                  </button>
                                </td>
                                <td className="px-3 py-2.5 text-muted-foreground">
                                  {formatDetailDateTime(b.updatedAt)}
                                </td>
                                <td className="whitespace-nowrap px-3 py-2.5">
                                  <div className="flex flex-nowrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setBidDetail(b)}
                                      className="shrink-0 rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground hover:bg-muted"
                                    >
                                      详情
                                    </button>
                                    {showBidActions && b.status === 'pending' ? (
                                      <>
                                        <button
                                          type="button"
                                          disabled={bidBusyId === b.id}
                                          onClick={() => beginAcceptBid(b.id)}
                                          className="shrink-0 rounded-lg border border-primary/40 bg-primary/10 px-2 py-1 text-[11px] font-semibold text-foreground hover:bg-primary/20 disabled:opacity-50"
                                        >
                                          同意
                                        </button>
                                        <button
                                          type="button"
                                          disabled={bidBusyId === b.id}
                                          onClick={() => void handleRejectBid(b.id)}
                                          className="shrink-0 rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted disabled:opacity-50"
                                        >
                                          拒绝
                                        </button>
                                      </>
                                    ) : null}
                                  </div>
                                </td>
                              </tr>
                            ))}
                            {showAssigneeSummaryRow ? (
                              <tr
                                key="assignee-summary"
                                className="border-b border-border/80 last:border-0"
                              >
                                <td className="px-3 py-2.5 tabular-nums text-foreground">
                                  {bids.length + 1}
                                </td>
                                <td className="px-3 py-2.5 font-medium text-foreground">
                                  {task.assigneeProfileDisplayName?.trim() ? (
                                    task.assigneeProfileDisplayName.trim()
                                  ) : (
                                    <span className="font-normal text-muted-foreground">
                                      未设置（接单者尚未在个人中心保存显示名）
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2.5 text-foreground">接单开发者</td>
                                <td className="px-3 py-2.5 text-muted-foreground">—</td>
                                <td className={cn('px-3 py-2.5', taskStatusFlowCellClass(task.status))}>
                                  {TASK_STATUS_LABEL[task.status] ?? task.status}
                                </td>
                                <td className="px-3 py-2.5 text-muted-foreground">—</td>
                                <td className="px-3 py-2.5 text-muted-foreground">
                                  {formatDetailDateTime(task.updatedAt)}
                                </td>
                                <td className="px-3 py-2.5 text-muted-foreground">—</td>
                              </tr>
                            ) : null}
                          </>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
                ) : null}
              </div>
            </div>
          </Dialog.Description>

          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4">
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              {showClaimTaskCta ? (
                <button
                  type="button"
                  onClick={() => {
                    if (onBeginClaimBid) {
                      onBeginClaimBid(task);
                      return;
                    }
                    void onClaim(task.id).then((ok) => {
                      if (ok) onClose();
                    });
                  }}
                  className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  领取任务
                </button>
              ) : null}
              {task.status === 'pending_claim' && canClaim && task.viewerHasPendingBid ? (
                <span className="text-xs text-muted-foreground">已投标，等待需求方处理</span>
              ) : null}
              {task.status === 'pending_claim' && authReady && !sessionUid ? (
                <span className="text-xs text-muted-foreground">请先登录后再领取任务</span>
              ) : null}
              {task.status === 'pending_claim' &&
              authReady &&
              sessionUid &&
              !canClaim &&
              (role === 'requester' || role === 'validator') ? (
                <span className="text-xs text-muted-foreground">切换为「开发者」以领取</span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
            >
              关闭
            </button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>

    <Dialog.Root open={earlyAcceptBidId !== null} onOpenChange={(next) => !next && setEarlyAcceptBidId(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[212] bg-background/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-[213] w-[min(100vw-1.5rem,400px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-amber-500/35 bg-card p-0 shadow-xl outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
          onPointerDownOutside={() => setEarlyAcceptBidId(null)}
        >
          <div className="flex gap-3 border-b border-amber-500/20 bg-amber-500/10 px-4 py-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-400">
              <AlertTriangle className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <Dialog.Title className="text-base font-semibold leading-snug text-foreground">
                确定要这么早选定中标者吗？
              </Dialog.Title>
              {phaseSchedule ? (
                <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                  计划招募期至{' '}
                  <span className="font-medium text-foreground">
                    {formatRecruitPlannedEndCn(task.createdAt, phaseSchedule)}
                  </span>
                  ，当前距该节点仍超过 2 天，理论上还可以继续收集与比对投标。
                </p>
              ) : null}
            </div>
          </div>
          <Dialog.Description className="px-4 py-3 text-[13px] leading-relaxed text-foreground">
            一旦同意，任务会立即进入开发阶段，其余待审投标将被拒绝且无法恢复。请确认您已充分评估材料，仍希望现在就锁定人选。
          </Dialog.Description>
          <div className="flex flex-wrap justify-end gap-2 border-t border-border px-4 py-3">
            <button
              type="button"
              className="rounded-xl border border-border bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-muted"
              onClick={() => setEarlyAcceptBidId(null)}
            >
              再考虑一下
            </button>
            <button
              type="button"
              disabled={Boolean(earlyAcceptBidId && bidBusyId === earlyAcceptBidId)}
              className="rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
              onClick={() => confirmEarlyAcceptBid()}
            >
              仍要同意
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>

    <Dialog.Root open={bidDetail !== null} onOpenChange={(next) => !next && setBidDetail(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[220] bg-background/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-[221] flex max-h-[min(85vh,560px)] w-[min(100vw-2rem,420px)] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-border bg-card p-0 shadow-xl outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
          onPointerDownOutside={() => setBidDetail(null)}
        >
          {bidDetail ? (
            <>
              <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-4 pb-3 pt-4">
                <Dialog.Title className="text-base font-semibold leading-snug text-foreground">
                  投标详情
                </Dialog.Title>
                <button
                  type="button"
                  aria-label="关闭"
                  className="shrink-0 rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  onClick={() => setBidDetail(null)}
                >
                  <X size={18} />
                </button>
              </header>
              <Dialog.Description asChild>
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3 text-[13px]">
                  <dl className="space-y-2.5">
                    <div>
                      <dt className="text-[11px] font-medium text-muted-foreground">显示名</dt>
                      <dd className="mt-0.5 font-medium text-foreground">
                        {bidDetail.bidderProfileDisplayName?.trim() ||
                          bidDetail.bidderDisplayName?.trim() || (
                            <span className="font-normal text-muted-foreground">—</span>
                          )}
                      </dd>
                    </div>
                    {bidDetail.bidderProfileDisplayName?.trim() &&
                    bidDetail.bidderDisplayName?.trim() &&
                    bidDetail.bidderProfileDisplayName.trim() !== bidDetail.bidderDisplayName.trim() ? (
                      <div>
                        <dt className="text-[11px] font-medium text-muted-foreground">账号显示名</dt>
                        <dd className="mt-0.5 text-foreground">{bidDetail.bidderDisplayName.trim()}</dd>
                      </div>
                    ) : null}
                    <div>
                      <dt className="text-[11px] font-medium text-muted-foreground">投标者 UID</dt>
                      <dd className="mt-0.5 break-all font-mono text-[11px] text-muted-foreground" title={bidDetail.bidderId}>
                        {bidDetail.bidderId}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-muted-foreground">Demo 链接</dt>
                      <dd className="mt-0.5">
                        {bidDetail.demoUrl?.trim() ? (
                          <a
                            href={bidDetail.demoUrl.trim()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="break-all text-primary underline-offset-2 hover:underline"
                          >
                            {bidDetail.demoUrl.trim()}
                          </a>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-muted-foreground">投标状态</dt>
                      <dd
                        className={cn(
                          'mt-0.5 font-medium',
                          AGENT_TASK_BID_STATUS_CELL_CLASS[bidDetail.status],
                        )}
                      >
                        {AGENT_TASK_BID_STATUS_LABEL[bidDetail.status] ?? bidDetail.status}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-muted-foreground">计划书</dt>
                      <dd className="mt-0.5 flex flex-col gap-2">
                        <span className="break-all text-foreground">{bidDetail.proposalFileName || '—'}</span>
                        <button
                          type="button"
                          onClick={() => void openProposalDownload(bidDetail.proposalPath)}
                          className="w-fit rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-primary/20"
                        >
                          下载计划书
                        </button>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-muted-foreground">提交时间</dt>
                      <dd className="mt-0.5 tabular-nums text-muted-foreground">
                        {formatDetailDateTime(bidDetail.createdAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-muted-foreground">记录更新时间</dt>
                      <dd className="mt-0.5 tabular-nums text-muted-foreground">
                        {formatDetailDateTime(bidDetail.updatedAt)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </Dialog.Description>
              <footer className="shrink-0 border-t border-border px-4 py-3">
                <button
                  type="button"
                  onClick={() => setBidDetail(null)}
                  className="w-full rounded-xl border border-border bg-background py-2 text-sm font-medium text-foreground hover:bg-muted"
                >
                  关闭
                </button>
              </footer>
            </>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    </>
  );
}
