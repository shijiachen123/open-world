'use client';

import {useCallback, useEffect, useState, Fragment} from 'react';
import type {RealtimePostgresChangesPayload} from '@supabase/realtime-js';
import {ExternalLink, Loader2} from 'lucide-react';
import {
  AGENT_TASK_PROGRESS_EVENTS_TABLE,
  type AgentTaskProgressEventRow,
  fetchAgentTaskProgressEvents,
  insertAgentTaskProgressEvent,
  mapProgressEventRow,
} from '@/lib/agent-tasks/supabase-tasks';
import {getSupabaseBrowserClient} from '@/lib/supabase/client';
import {AgentTaskSolutionSubmitForm} from '@/components/quest-hub/AgentTaskSolutionSubmitForm';
import {QuestTaskReferenceAttachments} from '@/components/quest-hub/QuestTaskReferenceAttachments';
import {canAccessDevPortal} from '@/lib/auth/dev-portal-access';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {cn} from '@/lib/utils';
import type {QuestTask, QuestTaskProgressEvent, SolutionDeliveryMeta, UserRole} from '@/types/openworld';

function isSolutionDeliveryMetaFilled(d: SolutionDeliveryMeta | undefined): boolean {
  if (!d) return false;
  return Boolean(
    d.agentHttpUrl?.trim() ||
      d.sourceRepoUrl?.trim() ||
      d.projectUrls?.trim() ||
      d.supplementCoreFields?.trim() ||
      d.deliveryNotes?.trim() ||
      d.onlineDocUrls?.trim() ||
      d.onlineDocAccessNote?.trim() ||
      d.testAccount?.trim() ||
      d.testPassword?.trim(),
  );
}

function MetaHttpCard({label, href}: {label: string; href?: string}) {
  const h = href?.trim();
  if (!h) return null;
  return (
    <div className="rounded-lg border border-border/60 bg-background/70 px-3 py-2.5">
      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        <ExternalLink className="size-3 shrink-0 opacity-80" aria-hidden />
        {label}
      </div>
      <a
        href={h}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1.5 block break-all text-sm font-medium text-primary underline-offset-2 hover:underline"
      >
        {h}
      </a>
    </div>
  );
}

function formatEventTime(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '—';
  try {
    return new Date(t).toLocaleString('zh-CN', {dateStyle: 'short', timeStyle: 'short'});
  } catch {
    return '—';
  }
}

type Props = {
  task: QuestTask;
  sessionUid: string | null;
  role: UserRole;
  onRefreshTasks: () => Promise<void>;
  submitTaskForReviewQuick: (taskId: string) => Promise<boolean>;
  requesterResolveTaskReview: (
    taskId: string,
    outcome: 'pending_settlement' | 'in_progress',
  ) => Promise<boolean>;
  requesterCompleteSettlement: (taskId: string) => Promise<boolean>;
};

export function QuestTaskWorkflowPanel({
  task,
  sessionUid,
  role,
  onRefreshTasks,
  submitTaskForReviewQuick,
  requesterResolveTaskReview,
  requesterCompleteSettlement,
}: Props) {
  const showDevPortal = canAccessDevPortal(role, Boolean(sessionUid));
  const isParty = task.viewerRelation === 'published' || task.viewerRelation === 'claimed';
  const canSee =
    (task.status === 'in_progress' ||
      task.status === 'pending_review' ||
      task.status === 'pending_settlement') &&
    isParty;

  const hasSolutionFiles = Boolean(task.solutionAttachments && task.solutionAttachments.length > 0);
  const hasDeliverySnapshot = isSolutionDeliveryMetaFilled(task.solutionDeliveryMeta);
  /** 发单人 / 接单方：协作进行中，或有方案附件 / 已提交的链接与说明快照时展示 */
  const showHub = isParty && (canSee || hasSolutionFiles || hasDeliverySnapshot);

  const [events, setEvents] = useState<QuestTaskProgressEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [solutionDialogOpen, setSolutionDialogOpen] = useState(false);
  const [noteBody, setNoteBody] = useState('');
  const [noteLink, setNoteLink] = useState('');
  const [noteSubmitting, setNoteSubmitting] = useState(false);
  const [reviewBusy, setReviewBusy] = useState<'pass' | 'reject' | null>(null);
  const [settlementBusy, setSettlementBusy] = useState(false);
  const [submitReviewBusy, setSubmitReviewBusy] = useState(false);
  const [rejectNote, setRejectNote] = useState('');

  const reloadEvents = useCallback(async () => {
    setEventsLoading(true);
    const res = await fetchAgentTaskProgressEvents(task.id);
    setEventsLoading(false);
    if (!res.error) setEvents(res.events);
    else setEvents([]);
  }, [task.id]);

  useEffect(() => {
    if (!canSee) {
      setEvents([]);
      return;
    }
    void reloadEvents();
  }, [canSee, task.id, task.status, reloadEvents]);

  useEffect(() => {
    if (!canSee || !task.id) return;
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`agent-task-progress:${task.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: AGENT_TASK_PROGRESS_EVENTS_TABLE,
          filter: `task_id=eq.${task.id}`,
        },
        (payload: RealtimePostgresChangesPayload<AgentTaskProgressEventRow>) => {
          const row = payload.new;
          if (
            !row ||
            typeof row !== 'object' ||
            typeof (row as AgentTaskProgressEventRow).id !== 'string'
          ) {
            return;
          }
          const ev = mapProgressEventRow(row as AgentTaskProgressEventRow);
          setEvents((prev) => {
            if (prev.some((p) => p.id === ev.id)) return prev;
            return [ev, ...prev].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
          });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [canSee, task.id]);

  const authorLabel = useCallback(
    (authorId: string) => {
      if (sessionUid && authorId === sessionUid) return '我';
      if (task.viewerRelation === 'published') return '接单方';
      return '发单人';
    },
    [sessionUid, task.viewerRelation],
  );

  const onPostNote = async () => {
    const body = noteBody.trim();
    if (!body) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('openworld:toast', {detail: {title: '请填写留言内容'}}));
      }
      return;
    }
    setNoteSubmitting(true);
    const link = noteLink.trim() || null;
    const {error} = await insertAgentTaskProgressEvent(task.id, body, link);
    setNoteSubmitting(false);
    if (error) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('openworld:toast', {
            detail: {title: error === 'not_signed_in' ? '请先登录' : `同步失败：${error}`},
          }),
        );
      }
      return;
    }
    setNoteBody('');
    setNoteLink('');
    await reloadEvents();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('openworld:toast', {detail: {title: '已发布留言'}}));
    }
  };

  const onPassReview = async () => {
    setReviewBusy('pass');
    const ok = await requesterResolveTaskReview(task.id, 'pending_settlement');
    setReviewBusy(null);
    if (ok) await onRefreshTasks();
  };

  const onCompleteSettlement = async () => {
    setSettlementBusy(true);
    const ok = await requesterCompleteSettlement(task.id);
    setSettlementBusy(false);
    if (ok) await onRefreshTasks();
  };

  const onRejectReview = async () => {
    setReviewBusy('reject');
    const note = rejectNote.trim();
    if (note) {
      const {error} = await insertAgentTaskProgressEvent(task.id, `【退回开发】${note}`, null);
      if (error) {
        setReviewBusy(null);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('openworld:toast', {detail: {title: `记录说明失败：${error}`}}));
        }
        return;
      }
    }
    const ok = await requesterResolveTaskReview(task.id, 'in_progress');
    setReviewBusy(null);
    if (ok) {
      setRejectNote('');
      await onRefreshTasks();
      await reloadEvents();
    }
  };

  const onQuickSubmitReview = async () => {
    setSubmitReviewBusy(true);
    const ok = await submitTaskForReviewQuick(task.id);
    setSubmitReviewBusy(false);
    if (ok) await onRefreshTasks();
  };

  if (!showHub) return null;

  const isPublisher = task.viewerRelation === 'published';
  const isAssignee = task.viewerRelation === 'claimed';
  const inDev = task.status === 'in_progress';
  const inReview = task.status === 'pending_review';
  const inSettlement = task.status === 'pending_settlement';
  /** 开发中与「验收材料」合并展示；待验收 / 待结算仍单独展示阶段操作栏 */
  const showPhaseOpsColumn = canSee && !inDev;

  const phaseLabel = inDev ? '开发中' : inReview ? '待验收' : inSettlement ? '待结算' : task.status === 'completed' ? '已完成' : '—';

  const dm = task.solutionDeliveryMeta;
  const projectUrlLines =
    dm?.projectUrls
      ?.split('\n')
      .map((s) => s.trim())
      .filter((s) => s.startsWith('http')) ?? [];
  const onlineDocUrlLines =
    dm?.onlineDocUrls
      ?.split('\n')
      .map((s) => s.trim())
      .filter((s) => s.startsWith('http')) ?? [];

  function StepBadge({n}: {n: number}) {
    return (
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-primary/40 bg-primary/10 text-xs font-bold text-primary">
        {n}
      </span>
    );
  }

  return (
    <Fragment>
      <section className="overflow-hidden rounded-xl border border-border bg-muted/15">
      <div className="border-b border-border bg-muted/30 px-4 py-3">
        <h3 className="text-sm font-semibold tracking-tight text-foreground">交付与协作</h3>
        <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">
          {isPublisher ? (
            <>
              <span className="font-medium text-foreground/90">① 对方交付的材料</span>
              用于你按约定验收：查看链接与说明、必要时下载附件；与接单方同步沟通请用
              {showPhaseOpsColumn ? '第 ③ 栏' : '下方'}「过程留言」。
              {showPhaseOpsColumn ? (
                <>
                  {' '}
                  <span className="font-medium text-foreground/90">② 阶段操作</span>
                  在待验收、待结算出现，由你完成验收或结案相关操作。
                </>
              ) : null}
            </>
          ) : (
            <>
              <span className="font-medium text-foreground/90">① 验收材料</span>
              展示你同步到本任务的方案链接、说明与附件；开发中可在同区用「填写方案」更新，并用「提交验收」推进状态。
              {showPhaseOpsColumn ? (
                <>
                  {' '}
                  <span className="font-medium text-foreground/90">② 阶段操作</span>
                  由发单人在待验收、待结算操作；你只需关注材料与留言。
                </>
              ) : null}
            </>
          )}{' '}
          <span className="font-medium text-foreground/90">{showPhaseOpsColumn ? '③' : '②'} 过程留言</span>
          仅沟通留痕，不自动改任务状态。
        </p>
        {canSee ? (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-background/80 px-2.5 py-1 text-[11px] text-muted-foreground">
            <span className="font-medium text-foreground">当前阶段</span>
            <span className="rounded bg-primary/15 px-1.5 py-0.5 font-semibold text-primary">{phaseLabel}</span>
          </p>
        ) : hasDeliverySnapshot || hasSolutionFiles ? (
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
            任务已不在开发/验收/结算操作期；下方为当时提交的验收材料留存。
          </p>
        ) : null}
      </div>

      <div className="divide-y divide-border/80">
        {/* ① 验收材料 */}
        <div className="flex gap-3 px-4 py-4">
          <StepBadge n={1} />
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <h4 className="text-sm font-semibold text-foreground">
                {isPublisher ? '对方提交的验收材料' : '验收材料'}
              </h4>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                {isPublisher ? (
                  <>
                    建议按此顺序<strong className="font-medium text-foreground/90">验收</strong>：先打开下方{' '}
                    <strong className="text-foreground/90">HTTP 链接</strong>
                    （Agent、仓库、Demo、在线文档）做体验与核对，再看说明与测试账号，最后按需下载文档附件。
                  </>
                ) : (
                  <>
                    以下为<strong className="font-medium text-foreground/90">你已同步到本任务</strong>的交付快照。开发中若需更新链接、说明或附件，请点同区「填写方案」；发单人将在此查看。
                  </>
                )}
              </p>
            </div>

            {hasDeliverySnapshot && dm ? (
              <div className="space-y-3 rounded-lg border border-border/50 bg-background/40 p-3">
                <div className="text-[11px] font-semibold text-foreground">HTTP 链接</div>
                <div className="grid gap-2">
                  <MetaHttpCard label="Agent 服务" href={dm.agentHttpUrl} />
                  <MetaHttpCard label="源码仓库" href={dm.sourceRepoUrl} />
                  {projectUrlLines.map((line, i) => (
                    <MetaHttpCard
                      key={`p-${i}-${line.slice(0, 32)}`}
                      label={projectUrlLines.length > 1 ? `项目 / 其它 ${i + 1}` : '项目 / Demo / 其它'}
                      href={line}
                    />
                  ))}
                  {onlineDocUrlLines.map((line, i) => (
                    <MetaHttpCard
                      key={`d-${i}-${line.slice(0, 32)}`}
                      label={onlineDocUrlLines.length > 1 ? `在线文档 ${i + 1}` : '在线文档'}
                      href={line}
                    />
                  ))}
                </div>
                {dm.onlineDocAccessNote?.trim() ? (
                  <div className="border-t border-border/60 pt-3">
                    <div className="text-[11px] font-semibold text-foreground">在线文档访问说明</div>
                    <p className="mt-1.5 whitespace-pre-wrap text-[12px] leading-relaxed text-muted-foreground">
                      {dm.onlineDocAccessNote.trim()}
                    </p>
                  </div>
                ) : null}
                {dm.supplementCoreFields?.trim() || dm.deliveryNotes?.trim() ? (
                  <div className="space-y-2 border-t border-border/60 pt-3">
                    {dm.supplementCoreFields?.trim() ? (
                      <div>
                        <div className="text-[11px] font-semibold text-foreground">补充核心字段</div>
                        <p className="mt-1 whitespace-pre-wrap text-[12px] leading-relaxed text-foreground/90">
                          {dm.supplementCoreFields.trim()}
                        </p>
                      </div>
                    ) : null}
                    {dm.deliveryNotes?.trim() ? (
                      <div>
                        <div className="text-[11px] font-semibold text-foreground">交付说明</div>
                        <p className="mt-1 whitespace-pre-wrap text-[12px] leading-relaxed text-foreground/90">
                          {dm.deliveryNotes.trim()}
                        </p>
                      </div>
                    ) : null}
                  </div>
                ) : null}
                {dm.testAccount?.trim() || dm.testPassword?.trim() ? (
                  <div className="border-t border-border/60 pt-3">
                    <div className="text-[11px] font-semibold text-foreground">
                      {isPublisher ? '对方提供的测试账号' : '验收用登录'}
                    </div>
                    <dl className="mt-2 grid gap-1.5 text-[12px] sm:grid-cols-[auto_1fr] sm:gap-x-3">
                      {dm.testAccount?.trim() ? (
                        <>
                          <dt className="text-muted-foreground">账号</dt>
                          <dd className="font-mono text-foreground">{dm.testAccount.trim()}</dd>
                        </>
                      ) : null}
                      {dm.testPassword?.trim() ? (
                        <>
                          <dt className="text-muted-foreground">密码</dt>
                          <dd className="break-all font-mono text-foreground">{dm.testPassword.trim()}</dd>
                        </>
                      ) : null}
                    </dl>
                  </div>
                ) : null}
              </div>
            ) : null}

            {!hasDeliverySnapshot && (canSee || hasSolutionFiles) ? (
              <>
                {isPublisher ? (
                  <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[12px] leading-relaxed text-amber-900 dark:text-amber-100/95">
                    对方尚未同步完整的 Agent / 仓库等 HTTP 链接（可能使用了「提交验收」快捷入口）。你可先在过程留言说明期望，或等待对方通过「填写方案」补全后再验收。
                  </p>
                ) : isAssignee ? (
                  <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[12px] leading-relaxed text-amber-900 dark:text-amber-100/95">
                    尚未同步方案中的 Agent / 仓库等 HTTP 链接（例如使用了「提交验收」快捷入口）。请
                    {showDevPortal ? (
                      <>
                        {' '}
                        <button
                          type="button"
                          onClick={() => setSolutionDialogOpen(true)}
                          className="font-medium text-primary underline underline-offset-2 hover:opacity-90"
                        >
                          在此填写方案
                        </button>
                      </>
                    ) : (
                      <span className="font-medium">在方案提交入口</span>
                    )}{' '}
                    补全并重新提交，或通过下方「过程留言」提供链接。
                  </p>
                ) : null}
              </>
            ) : null}

            <div>
              <div className="text-[11px] font-semibold text-foreground">文档附件</div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">需登录后由平台签发短期下载链接。</p>
              {hasSolutionFiles ? (
                <div className="mt-2 rounded-lg border border-border/60 bg-background/60 p-3">
                  <QuestTaskReferenceAttachments taskId={task.id} items={task.solutionAttachments ?? []} />
                </div>
              ) : (
                <p className="mt-2 rounded-lg border border-dashed border-border/70 bg-background/40 px-3 py-2.5 text-[12px] text-muted-foreground">
                  {isAssignee && inDev ? (
                    <>
                      尚未上传文档。请
                      {showDevPortal ? (
                        <button
                          type="button"
                          onClick={() => setSolutionDialogOpen(true)}
                          className="font-medium text-primary underline-offset-2 hover:underline"
                        >
                          在此填写方案
                        </button>
                      ) : (
                        <span className="font-medium text-foreground">在方案提交入口</span>
                      )}{' '}
                      上传说明类文件（.md / PDF 等）。
                    </>
                  ) : isPublisher ? (
                    '暂无文档附件。可请对方在「填写方案」中上传，或通过过程留言说明需要哪些材料。'
                  ) : (
                    '暂无文档附件。可与对方在「过程留言」确认是否需补传。'
                  )}
                </p>
              )}
            </div>

            {!hasDeliverySnapshot && !hasSolutionFiles ? (
              <p className="rounded-lg border border-dashed border-border/70 bg-background/40 px-3 py-2.5 text-[12px] text-muted-foreground">
                {isAssignee && inDev ? (
                  <>
                    暂无验收材料。请
                    {showDevPortal ? (
                      <button
                        type="button"
                        onClick={() => setSolutionDialogOpen(true)}
                        className="font-medium text-primary underline-offset-2 hover:underline"
                      >
                        在此填写方案
                      </button>
                    ) : (
                      <span className="font-medium text-foreground">在方案提交入口</span>
                    )}{' '}
                    填写 Agent 与仓库链接、说明与附件后提交验收。
                  </>
                ) : isPublisher ? (
                  '暂无验收材料。请等待对方提交，或通过过程留言沟通时间与范围。'
                ) : (
                  '暂无验收材料。请与对方在「过程留言」沟通。'
                )}
              </p>
            ) : null}

            {canSee && inDev && isPublisher ? (
              <div className="space-y-2 rounded-lg border border-border/80 bg-background/70 px-3 py-3">
                <h5 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  开发中 · 发单人提示
                </h5>
                <p className="text-[12px] leading-relaxed text-muted-foreground">
                  接单方会在此补充方案与链接；你无需在此上传。若有范围或优先级要求，请用下方「过程留言」说明。
                </p>
              </div>
            ) : null}

            {canSee && inDev && isAssignee ? (
              <div className="space-y-3 rounded-lg border border-border/80 bg-background/70 px-3 py-3">
                <div>
                  <h5 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    方案填写与提交
                  </h5>
                  <p className="mt-1 text-[12px] leading-relaxed text-foreground">
                    点击「填写方案」在弹窗中填齐链接与说明并提交后，任务进入待验收；若材料未齐仅用「提交验收」，发单人可能看不到完整信息。日常进度请用下方「过程留言」。
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                  {showDevPortal ? (
                    <button
                      type="button"
                      onClick={() => setSolutionDialogOpen(true)}
                      className="inline-flex items-center justify-center rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-sm font-medium text-foreground hover:bg-primary/20"
                    >
                      填写方案
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={submitReviewBusy}
                    onClick={() => void onQuickSubmitReview()}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {submitReviewBusy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                    提交验收
                  </button>
                  <span className="text-[11px] text-muted-foreground">
                    「提交验收」仅改任务状态；完整材料请在「填写方案」中维护。
                  </span>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* ② 阶段操作（开发中已并入①，此处仅待验收 / 待结算） */}
        {canSee && showPhaseOpsColumn ? (
          <div className="flex gap-3 px-4 py-4">
            <StepBadge n={2} />
            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <h4 className="text-sm font-semibold text-foreground">阶段操作</h4>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  {isPublisher
                    ? '以下操作由你执行，会改变任务状态，请确认无误后再点。'
                    : '以下为发单人侧操作区；你无需点击此处按钮。'}
                </p>
              </div>

              {inSettlement ? (
                isPublisher ? (
                  <p className="text-[13px] leading-relaxed text-foreground">
                    <span className="font-medium">待结算：</span>
                    验收已通过。确认已向开发者打款后，点击「结算完成」结案。
                  </p>
                ) : (
                  <p className="text-[13px] leading-relaxed text-muted-foreground">
                    <span className="font-medium text-foreground">待结算：</span>
                    验收已通过。请等待发单人确认打款并点击结案；你可关注过程留言。
                  </p>
                )
              ) : inReview ? (
                isPublisher ? (
                  <p className="text-[13px] leading-relaxed text-foreground">
                    <span className="font-medium">待验收：</span>
                    请对照任务约定与下方材料做验收；需要返工时使用「退回开发」。
                  </p>
                ) : (
                  <p className="text-[13px] leading-relaxed text-muted-foreground">
                    <span className="font-medium text-foreground">待验收：</span>
                    请等待发单人验收。若对方通过过程留言提出修改，请及时响应；返工后任务会回到开发中。
                  </p>
                )
              ) : null}

              {inSettlement && isPublisher ? (
                <div className="space-y-2 rounded-lg border border-border/80 bg-background/70 px-3 py-3">
                  <p className="text-[12px] leading-relaxed text-muted-foreground">
                    确认赏金已支付给开发者后操作（演示环境无真实打款）。
                  </p>
                  <button
                    type="button"
                    disabled={settlementBusy}
                    onClick={() => void onCompleteSettlement()}
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    {settlementBusy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                    结算完成（已打款）
                  </button>
                </div>
              ) : null}

              {inReview && isPublisher ? (
                <div className="space-y-3 rounded-lg border border-border/80 bg-background/70 px-3 py-3">
                  <label className="block">
                    <span className="text-[11px] font-medium text-muted-foreground">退回说明（选填，写入过程留言）</span>
                    <textarea
                      value={rejectNote}
                      onChange={(e) => setRejectNote(e.target.value)}
                      rows={2}
                      placeholder="例如：验收项 2 与约定不符，请修改后重新提交验收。"
                      className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={reviewBusy !== null}
                      onClick={() => void onPassReview()}
                      className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                    >
                      {reviewBusy === 'pass' ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2 className="size-4 animate-spin" aria-hidden />
                          处理中…
                        </span>
                      ) : (
                        '验收通过'
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={reviewBusy !== null}
                      onClick={() => void onRejectReview()}
                      className="rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
                    >
                      {reviewBusy === 'reject' ? (
                        <span className="inline-flex items-center gap-2">
                          <Loader2 className="size-4 animate-spin" aria-hidden />
                          处理中…
                        </span>
                      ) : (
                        '退回开发'
                      )}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* 过程留言（开发中与验收材料同屏时序号为 ②） */}
        {canSee ? (
          <div className="flex gap-3 px-4 py-4">
            <StepBadge n={showPhaseOpsColumn ? 3 : 2} />
            <div className="min-w-0 flex-1 space-y-3">
              <div>
                <h4 className="text-sm font-semibold text-foreground">过程留言</h4>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  时间线记录，便于留痕；<strong className="font-medium text-foreground">不会</strong>自动改任务状态。
                  {isPublisher
                    ? ' 对方打开本任务详情时，可实时看到新留言。'
                    : ' 发单人打开本任务详情时，可实时看到新留言。'}
                </p>
              </div>

              <div>
                {eventsLoading ? (
                  <p className="text-sm text-muted-foreground">加载中…</p>
                ) : events.length === 0 ? (
                  <p className="text-sm text-muted-foreground">暂无留言，可在下方写第一条。</p>
                ) : (
                  <ul className="max-h-52 space-y-2 overflow-y-auto pr-1 text-[13px]">
                    {events.map((ev) => (
                      <li
                        key={ev.id}
                        className="rounded-lg border border-border/60 bg-background/80 px-3 py-2"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="font-medium text-foreground">{authorLabel(ev.authorId)}</span>
                          <span className="text-[11px] tabular-nums text-muted-foreground">
                            {formatEventTime(ev.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap leading-relaxed text-foreground">{ev.body}</p>
                        {ev.linkUrl?.trim() ? (
                          <a
                            href={ev.linkUrl.trim()}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-block text-sm text-primary underline-offset-2 hover:underline"
                          >
                            {ev.linkUrl.trim()}
                          </a>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {sessionUid ? (
                <div className="space-y-2 rounded-lg border border-dashed border-border/80 bg-background/50 px-3 py-3">
                  <span className="text-[11px] font-medium text-muted-foreground">新增一条</span>
                  <textarea
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    rows={3}
                    placeholder={
                      isPublisher
                        ? '例如：请优先完成鉴权；验收时我会重点看稳定性。'
                        : '例如：本周已完成数据管道，Demo 见下栏链接。'
                    }
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
                  />
                  <input
                    type="url"
                    value={noteLink}
                    onChange={(e) => setNoteLink(e.target.value)}
                    placeholder="可选：链接（https://…）"
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
                  />
                  <button
                    type="button"
                    disabled={noteSubmitting}
                    onClick={() => void onPostNote()}
                    className={cn(
                      'inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-muted',
                      noteSubmitting && 'opacity-60',
                    )}
                  >
                    {noteSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                    发布留言
                  </button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">登录后可发布留言。</p>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </section>

      <Dialog open={solutionDialogOpen} onOpenChange={setSolutionDialogOpen}>
        <DialogContent
          showCloseButton
          overlayClassName="z-[230]"
          className="z-[231] flex max-h-[min(92vh,840px)] max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
        >
          <DialogHeader className="shrink-0 border-b border-border px-6 py-4 pr-12 text-left">
            <DialogTitle>填写方案与验收材料</DialogTitle>
            <DialogDescription>
              与开发者中心「方案提交」相同；提交成功后任务进入待验收，本页材料区将同步展示。
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
            <AgentTaskSolutionSubmitForm
              variant="card"
              fixedTaskId={task.id}
              submitLabel="提交方案并进入待验收"
              onSuccess={() => {
                setSolutionDialogOpen(false);
                void onRefreshTasks();
              }}
            />
          </div>
        </DialogContent>
      </Dialog>
    </Fragment>
  );
}
