'use client';

import {createPortal} from 'react-dom';
import {useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode} from 'react';

import {cn} from '@/lib/utils';

import {deleteAgentTaskDraftRow, listAgentTaskDraftRows, type AgentTaskDraftRow} from '@/lib/agent-task-drafts/supabase-client';

import {useOpenWorld} from '@/context/OpenWorldContext';
import {useSupabaseSessionUser} from '@/hooks/useSupabaseSessionUser';
import {TASK_STATUS_LABEL, TASK_TYPE_LABEL} from '@/lib/labels';

import {
  AGENT_TASK_CATEGORIES,
  AGENT_TASK_DRAFT_SAVED_EVENT,
  WORKSPACE_LOAD_AGENT_TASK_DRAFT_EVENT,
} from './agent-task-publish-constants';

const WORKSPACE_MODAL_SURFACE: CSSProperties = {
  background: '#1c1c1c',
  border: '1px solid #272725',
  borderRadius: '16px',
  boxShadow:
    '0 0 0 1px #13151714, 0 3px 3px 0 #00000008, 0 8px 7px 0 #0000000a, 0 17px 14px 0 #0000000d, 0 35px 29px 0 #0000000f, inset 0 -4px 4px 0 #0000000a',
  color: '#fff',
};

type WorkspaceTab = 'drafts' | 'publish' | 'domains' | 'likes';

function WorkspaceProjectsIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={14} height={14} fill="none" viewBox="0 0 14 14" aria-hidden>
      <g stroke="currentColor" strokeLinejoin="round" strokeWidth={1.231} clipPath="url(#ws_proj_clip)">
        <path d="M5.153 1.458H2.074a.616.616 0 0 0-.616.616v3.079c0 .34.276.616.616.616h3.079c.34 0 .616-.276.616-.616V2.074a.616.616 0 0 0-.616-.616ZM5.153 8.231H2.074a.616.616 0 0 0-.616.616v3.079c0 .34.276.616.616.616h3.079c.34 0 .615-.276.615-.616V8.847a.616.616 0 0 0-.615-.616ZM11.925 1.458H8.847a.616.616 0 0 0-.616.616v3.079c0 .34.276.615.616.615h3.078c.34 0 .616-.275.616-.615V2.074a.616.616 0 0 0-.616-.616ZM11.925 8.231H8.847a.616.616 0 0 0-.616.616v3.079c0 .34.276.616.616.616h3.078c.34 0 .616-.276.616-.616V8.847a.616.616 0 0 0-.616-.616Z" />
      </g>
      <defs>
        <clipPath id="ws_proj_clip">
          <path fill="currentColor" d="M0 0h14v14H0z" />
        </clipPath>
      </defs>
    </svg>
  );
}

function WorkspacePublishIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={14} height={14} fill="none" viewBox="0 0 14 14" aria-hidden>
      <g stroke="currentColor" strokeLinejoin="round" strokeWidth={1.167} clipPath="url(#ws_pub_clip)">
        <path strokeLinecap="round" d="M7 9.333c3.222 0 5.833-1.044 5.833-2.333S10.222 4.667 7 4.667 1.167 5.71 1.167 7 3.778 9.333 7 9.333" />
        <path strokeLinecap="round" d="M9.333 7c0 3.222-1.044 5.833-2.333 5.833S4.667 10.222 4.667 7 5.71 1.167 7 1.167 9.333 3.778 9.333 7" />
        <path d="M7 12.833A5.833 5.833 0 1 0 7 1.167a5.833 5.833 0 0 0 0 11.666Z" />
      </g>
      <defs>
        <clipPath id="ws_pub_clip">
          <path fill="currentColor" d="M0 0h14v14H0z" />
        </clipPath>
      </defs>
    </svg>
  );
}

function WorkspaceDomainsIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={12} height={13} fill="none" viewBox="0 0 12 13" aria-hidden>
      <path
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.108}
        d="M10.53 7.204H1.107a.554.554 0 0 0-.554.554v3.325c0 .306.248.554.554.554h9.421a.554.554 0 0 0 .554-.554V7.758a.554.554 0 0 0-.554-.554M10.53.554H1.107a.554.554 0 0 0-.554.554v3.325c0 .306.248.554.554.554h9.421a.554.554 0 0 0 .555-.554V1.108a.554.554 0 0 0-.555-.554M2.494 2.77h.554M2.494 9.42h.554"
      />
    </svg>
  );
}

function WorkspaceLikesIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={13} height={12} fill="none" viewBox="0 0 13 12" aria-hidden>
      <path
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.167}
        d="M3.792.583A3.21 3.21 0 0 0 .583 3.792c0 3.208 3.792 6.125 5.834 6.803C8.458 9.917 12.25 7 12.25 3.792a3.208 3.208 0 0 0-5.833-1.845A3.2 3.2 0 0 0 3.792.582"
      />
    </svg>
  );
}

function ModalCloseIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={20} height={20} fill="none" viewBox="0 0 20 20" className="size-4" aria-hidden>
      <path
        fill="currentColor"
        d="M5.875 14.125a.836.836 0 0 1 0-1.18L8.822 10 5.875 7.054a.836.836 0 0 1 0-1.179.836.836 0 0 1 1.18 0L10 8.822l2.946-2.947a.836.836 0 0 1 1.179 0 .837.837 0 0 1 0 1.18L11.178 10l2.947 2.946a.837.837 0 0 1 0 1.179.837.837 0 0 1-1.18 0L10 11.178l-2.946 2.947a.837.837 0 0 1-1.179 0"
      />
    </svg>
  );
}

/** 参考稿中空状态的拼图插画 */
function EmptyIllustration() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={78} height={75} fill="none" viewBox="0 0 78 75" className="h-[75px] w-[78px]" aria-hidden>
      <g fill="#fff" opacity={0.3}>
        <path d="M32.3 13.915c4.866-1.123 9.733 1.966 10.872 6.898q.175.763.222 1.518l12.601-2.91 3.345 14.482a7.4 7.4 0 0 0-2.282.168c-4.054.936-6.572 5.027-5.623 9.137.95 4.11 5.005 6.684 9.06 5.748a7.4 7.4 0 0 0 2.124-.849l3.343 14.483-14.285 3.298a7.7 7.7 0 0 0-.178-2.31c-.95-4.111-5.006-6.685-9.06-5.749s-6.572 5.027-5.623 9.138c.18.778.47 1.501.852 2.156L23.383 72.42l-2.985-12.935a9 9 0 0 1-2.138.79C13.395 61.4 8.528 58.31 7.39 53.377s1.882-9.842 6.747-10.965a9 9 0 0 1 2.268-.228L13.417 29.25l12.602-2.908a9.4 9.4 0 0 1-.465-1.461c-1.14-4.933 1.882-9.843 6.747-10.966m-.663 35.913.899 3.893 12.46-2.876-.899-3.894zm-4.793-2.996.899 3.895 3.894-.9-.9-3.894zm16.354-3.776.899 3.895 3.895-.9-.9-3.894zM28.04 34.252l1.798 7.787 3.893-.898-1.797-7.788zm8.566-1.978 1.798 7.788 3.894-.9-1.798-7.787zM71.712 9.335a1 1 0 0 1 .623-.623l2.035-.695c.903-.308.903-1.584 0-1.892l-2.035-.695a1 1 0 0 1-.623-.623l-.694-2.035c-.308-.902-1.585-.902-1.893 0l-.695 2.035a1 1 0 0 1-.623.623l-2.035.695c-.902.308-.902 1.584 0 1.892l2.035.695a1 1 0 0 1 .623.623l.695 2.035c.308.902 1.585.902 1.893 0z" />
      </g>
    </svg>
  );
}

function EmptyPanel({title, description}: {title: string; description: string}) {
  return (
    <div className="flex min-h-[400px] w-full flex-col items-center justify-center text-[#666]">
      <EmptyIllustration />
      <h3 className="mb-2 mt-0 text-2xl font-semibold text-white/50">{title}</h3>
      <p className="text-center text-sm text-white/40">{description}</p>
    </div>
  );
}

function formatDraftSavedAt(ts?: number): string {
  if (ts == null || !Number.isFinite(ts)) return '';
  try {
    return new Date(ts).toLocaleString('zh-CN', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function formatDraftUpdatedIso(iso: string): string {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? formatDraftSavedAt(t) : '';
}

export type WorkspaceModalProps = {
  open: boolean;
  onClose: () => void;
  /** 「发布」标签页内容（发布任务表单） */
  publishSlot: ReactNode;
  /** 从「我发布的 / 我领取的 / 我的任务（管理员）」列表打开任务详情：先关闭工作台，再由父级打开大厅详情弹窗 */
  onOpenTaskDetail?: (taskId: string) => void;
  /** 从菜单「我发布的任务 / 我接的任务」进入时由父级传入，保持到关闭弹窗 */
  workspaceEntry?: 'published' | 'assigned' | null;
};

export function WorkspaceModal({
  open,
  onClose,
  publishSlot,
  onOpenTaskDetail,
  workspaceEntry,
}: WorkspaceModalProps) {
  const titleId = useId();
  const [tab, setTab] = useState<WorkspaceTab>('publish');
  const [domainsSegment, setDomainsSegment] = useState<'published' | 'assigned'>('published');
  const {user, loading: sessionLoading} = useSupabaseSessionUser();
  const {tasks, tasksLoading, role} = useOpenWorld();

  const workspaceTabs = useMemo((): Array<{id: WorkspaceTab; label: string; icon: React.ReactNode}> => {
    const domainsLabel =
      role === 'admin' ? '我的任务' : role === 'requester' ? '我发布的' : '我领取的';
    return [
      {id: 'drafts', label: '草稿箱', icon: <WorkspaceProjectsIcon />},
      {id: 'publish', label: '发布', icon: <WorkspacePublishIcon />},
      {id: 'domains', label: domainsLabel, icon: <WorkspaceDomainsIcon />},
      {id: 'likes', label: '喜欢', icon: <WorkspaceLikesIcon />},
    ];
  }, [role]);

  const myPublishedTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.viewerRelation === 'published')
        .slice()
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [tasks],
  );

  const myAssignedTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.viewerRelation === 'claimed')
        .slice()
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    [tasks],
  );

  const showMyTasksSegmentToggle = role === 'admin';

  const myTasksPanelTitle =
    role === 'admin' ? '我的任务' : role === 'requester' ? '我发布的任务' : '我领取的任务';

  const myTasksPanelDescription = useMemo(() => {
    if (role === 'requester') {
      return '当前账号在任务大厅已发布的正式任务（不含草稿箱）；状态与大厅实时同步。';
    }
    if (role === 'developer' || role === 'validator') {
      return '当前账号已领取或进行中的任务；与任务大厅一致。';
    }
    return domainsSegment === 'published'
      ? '当前账号在任务大厅已发布的正式任务（不含草稿箱）；状态与大厅实时同步。'
      : '当前账号已领取或进行中的任务；与任务大厅列表一致。';
  }, [role, domainsSegment]);

  const activeMyTasksList = useMemo(() => {
    if (role === 'admin') return domainsSegment === 'published' ? myPublishedTasks : myAssignedTasks;
    if (role === 'requester') return myPublishedTasks;
    return myAssignedTasks;
  }, [role, domainsSegment, myPublishedTasks, myAssignedTasks]);

  const emptyMyTasksTitle = useMemo(() => {
    if (role === 'requester') return '暂无已发布任务';
    if (role === 'developer' || role === 'validator') return '暂无已领取任务';
    return domainsSegment === 'published' ? '暂无已发布任务' : '暂无已接任务';
  }, [role, domainsSegment]);

  const emptyMyTasksDescription = useMemo(() => {
    if (role === 'requester') {
      return '在「发布」页提交任务后，将出现在此列表；草稿仍在左侧「草稿箱」管理。';
    }
    if (role === 'developer' || role === 'validator') {
      return '在任务大厅领取或中标后，任务将出现在此列表。';
    }
    return domainsSegment === 'published'
      ? '在「发布」页提交任务后，将出现在此列表；草稿仍在左侧「草稿箱」管理。'
      : '在任务大厅领取或中标后，任务将出现在此列表。';
  }, [role, domainsSegment]);

  const loginMyTasksEmptyDescription = useMemo(() => {
    if (role === 'requester') {
      return '登录同一账号后，将列出你在任务大厅发布的任务。';
    }
    if (role === 'developer' || role === 'validator') {
      return '登录同一账号后，将列出你在任务大厅领取的任务。';
    }
    return '登录同一账号后，将列出你在任务大厅发布或领取的任务。';
  }, [role]);

  const [draftRows, setDraftRows] = useState<AgentTaskDraftRow[]>([]);
  const [draftsLoading, setDraftsLoading] = useState(false);
  const [draftsFetchError, setDraftsFetchError] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      if (workspaceEntry === 'published' || workspaceEntry === 'assigned') {
        setTab('domains');
        if (role === 'requester') {
          setDomainsSegment('published');
        } else if (role === 'developer' || role === 'validator') {
          setDomainsSegment('assigned');
        } else {
          setDomainsSegment(workspaceEntry);
        }
      } else {
        setTab('publish');
      }
    }
    wasOpenRef.current = open;
  }, [open, workspaceEntry, role]);

  useEffect(() => {
    if (!open || sessionLoading) return;
    let cancelled = false;

    const refreshDrafts = async () => {
      setDraftsLoading(true);
      setDraftsFetchError(null);
      const {rows, error} = await listAgentTaskDraftRows();
      if (cancelled) return;
      setDraftsLoading(false);
      if (error === 'not_signed_in') {
        setDraftRows([]);
        setDraftsFetchError(null);
        return;
      }
      if (error) {
        setDraftRows([]);
        setDraftsFetchError(error);
        return;
      }
      setDraftRows(rows);
    };

    const onSaved = () => {
      void refreshDrafts();
    };

    void refreshDrafts();
    window.addEventListener(AGENT_TASK_DRAFT_SAVED_EVENT, onSaved);
    return () => {
      cancelled = true;
      window.removeEventListener(AGENT_TASK_DRAFT_SAVED_EVENT, onSaved);
    };
  }, [open, sessionLoading, user?.id]);

  useEffect(() => {
    if (!open || sessionLoading || tab !== 'drafts') return;
    void (async () => {
      setDraftsFetchError(null);
      const {rows, error} = await listAgentTaskDraftRows();
      if (error && error !== 'not_signed_in') setDraftsFetchError(error);
      else if (!error) setDraftRows(rows);
    })();
  }, [open, tab, sessionLoading, user?.id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleContinueDraftEdit = (draftId: string) => {
    setTab('publish');
    queueMicrotask(() => {
      window.dispatchEvent(new CustomEvent(WORKSPACE_LOAD_AGENT_TASK_DRAFT_EVENT, {detail: {draftId}}));
    });
  };

  const handleDeleteAgentTaskDraft = async (draftId: string) => {
    const {error} = await deleteAgentTaskDraftRow(draftId);
    if (error && error !== 'not_signed_in') {
      setDraftsFetchError(error);
      return;
    }
    setDraftRows((prev) => prev.filter((r) => r.id !== draftId));
    window.dispatchEvent(new CustomEvent(AGENT_TASK_DRAFT_SAVED_EVENT));
  };

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-end justify-center bg-black/70 p-0 sm:p-4 md:items-center"
      role="presentation"
    >
      <div
        className={cn(
          'relative flex min-h-[min(733.5px,100dvh)] w-full flex-col overflow-hidden',
          'max-h-[100dvh] sm:max-h-[90vh]',
          'md:max-w-[min(920px,calc(100vw-2rem))]',
        )}
        style={WORKSPACE_MODAL_SURFACE}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="absolute right-3 top-3 z-10 flex size-9 items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          onClick={onClose}
          aria-label="关闭"
        >
          <ModalCloseIcon />
        </button>

        <p id={titleId} className="sr-only">
          工作区
        </p>
        <div className="flex min-h-0 flex-1 flex-col pt-12 md:pt-4">
          <div className="hidden px-6 pb-1 pt-2 text-base font-semibold tracking-tight text-white md:block md:px-8 md:pb-2 md:pt-6">
            工作区
          </div>

          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            {/* 左侧 Tab — 小屏横向滚动，桌面纵向 */}
            <div className="flex shrink-0 flex-col border-b border-white/[0.06] md:w-[200px] md:border-b-0 md:border-r md:border-white/[0.06] md:justify-start">
              <div
                role="tablist"
                aria-orientation="horizontal"
                className="flex gap-0.5 overflow-x-auto px-3 pb-2 pt-1 [-ms-overflow-style:none] [scrollbar-width:none] md:flex-col md:justify-start md:gap-0.5 md:overflow-visible md:px-3 md:py-6 [&::-webkit-scrollbar]:hidden"
              >
                {workspaceTabs.map((t) => {
                  const selected = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      tabIndex={selected ? 0 : -1}
                      data-state={selected ? 'active' : 'inactive'}
                      className={cn(
                        'tabs-trigger flex min-w-[5.5rem] shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-left text-[13px] transition-colors md:min-w-0 md:py-2.5',
                        selected
                          ? 'bg-white/[0.12] font-medium text-white'
                          : 'text-white/45 hover:bg-white/[0.06] hover:text-white/75',
                      )}
                      onClick={() => setTab(t.id)}
                    >
                      <span className="flex size-[14px] shrink-0 items-center justify-center [&_svg]:block">{t.icon}</span>
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 右侧内容 */}
            <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
              <div
                role="tabpanel"
                aria-hidden={tab !== 'drafts'}
                className={cn('h-full overflow-y-auto px-4 pb-8 pt-4 md:px-8 md:pb-10 md:pt-6', tab !== 'drafts' && 'hidden')}
              >
                <header className="mb-4 border-b border-white/[0.06] pb-4">
                  <h2 className="text-xl font-semibold text-white">草稿箱</h2>
                  <p className="mt-1 text-sm text-white/45">
                    草稿保存在你的 Supabase 账号下（RLS 隔离）；「保存草稿」或发布后列表会自动刷新。
                  </p>
                </header>
                {sessionLoading ? (
                  <p className="py-12 text-center text-sm text-white/45">正在确认登录状态…</p>
                ) : !user ? (
                  <EmptyPanel
                    title="登录后查看草稿"
                    description="请先登录或注册，保存的 Agent 任务草稿将同步到云端，换设备也可继续编辑。"
                  />
                ) : draftsFetchError ? (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100/95">
                    {/schema cache|agent_task_drafts|PGRST205|does not exist/i.test(draftsFetchError) ? (
                      <>
                        <p className="font-medium text-amber-50">云端尚未创建草稿表</p>
                        <p className="mt-2 leading-relaxed text-amber-100/85">
                          打开 Supabase Dashboard → <strong className="font-semibold">SQL Editor</strong>，粘贴并执行仓库中的{' '}
                          <code className="rounded bg-black/30 px-1 py-0.5 font-mono text-[11px]">
                            vex/supabase/migrations/20260507140000_agent_task_drafts.sql
                          </code>{' '}
                          全文，成功后等待数秒再刷新本页；请确认 .env 里的项目 URL 与执行 SQL 的项目一致。
                        </p>
                      </>
                    ) : (
                      <>草稿列表加载失败：{draftsFetchError}</>
                    )}
                  </div>
                ) : draftsLoading ? (
                  <p className="py-12 text-center text-sm text-white/45">加载草稿…</p>
                ) : draftRows.length === 0 ? (
                  <EmptyPanel title="暂无草稿" description="前往「发布」填写任务并保存草稿后，将在此按更新时间列出。" />
                ) : (
                  <ul className="space-y-3">
                    {draftRows.map((row) => {
                      const p = row.payload;
                      const savedLabel = formatDraftUpdatedIso(row.updated_at);
                      return (
                        <li key={row.id}>
                          <article className="rounded-xl border border-[#272725] bg-[#242424] p-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)]">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="min-w-0 flex-1 space-y-1">
                                <h3 className="truncate text-base font-semibold text-white">
                                  {(p.title ?? '').trim() || '未命名草稿'}
                                </h3>
                                <p className="text-xs text-white/45">
                                  {AGENT_TASK_CATEGORIES.find((c) => c.id === p.categoryId)?.label ?? '未分类'}
                                  <span className="mx-1.5 text-white/25">·</span>
                                  托管预算{' '}
                                  <span className="font-medium text-white/70">
                                    ¥
                                    {p.bountyAmount != null && Number.isFinite(p.bountyAmount)
                                      ? Number(p.bountyAmount).toLocaleString('zh-CN')
                                      : '—'}
                                  </span>
                                  {savedLabel ? (
                                    <>
                                      <span className="mx-1.5 text-white/25">·</span>
                                      更新于 {savedLabel}
                                    </>
                                  ) : null}
                                </p>
                              </div>
                              <div className="flex shrink-0 flex-wrap gap-2">
                                <button
                                  type="button"
                                  className="rounded-lg bg-[#72e3ad] px-3 py-1.5 text-xs font-medium text-[#1c1c1c] transition-opacity hover:opacity-90"
                                  onClick={() => handleContinueDraftEdit(row.id)}
                                >
                                  继续编辑
                                </button>
                                <button
                                  type="button"
                                  className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white/70 hover:bg-white/10"
                                  onClick={() => void handleDeleteAgentTaskDraft(row.id)}
                                >
                                  删除
                                </button>
                              </div>
                            </div>
                            <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-white/55">
                              {(p.description ?? '').trim() || '（暂无任务描述）'}
                            </p>
                          </article>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div
                role="tabpanel"
                aria-hidden={tab !== 'publish'}
                className={cn('h-full overflow-y-auto px-4 pb-8 pt-4 [-ms-overflow-style:none] [scrollbar-width:none] md:px-8 md:pb-10 md:pt-6 [&::-webkit-scrollbar]:hidden', tab !== 'publish' && 'hidden')}
              >
                {publishSlot}
              </div>

              <div
                role="tabpanel"
                aria-hidden={tab !== 'domains'}
                className={cn('h-full overflow-y-auto px-4 pb-8 pt-4 md:px-8 md:pb-10 md:pt-6', tab !== 'domains' && 'hidden')}
              >
                <header className="mb-4 border-b border-white/[0.06] pb-4">
                  <h2 className="text-xl font-semibold text-white">{myTasksPanelTitle}</h2>
                  <p className="mt-1 text-sm text-white/45">{myTasksPanelDescription}</p>
                  {showMyTasksSegmentToggle ? (
                    <div
                      role="tablist"
                      aria-label="任务范围"
                      className="mt-4 inline-flex rounded-lg border border-white/[0.08] bg-black/30 p-0.5"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={domainsSegment === 'published'}
                        className={cn(
                          'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                          domainsSegment === 'published'
                            ? 'bg-white/[0.14] text-white'
                            : 'text-white/45 hover:text-white/75',
                        )}
                        onClick={() => setDomainsSegment('published')}
                      >
                        我发布的
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={domainsSegment === 'assigned'}
                        className={cn(
                          'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                          domainsSegment === 'assigned'
                            ? 'bg-white/[0.14] text-white'
                            : 'text-white/45 hover:text-white/75',
                        )}
                        onClick={() => setDomainsSegment('assigned')}
                      >
                        我接的
                      </button>
                    </div>
                  ) : null}
                </header>
                {sessionLoading ? (
                  <p className="py-12 text-center text-sm text-white/45">正在确认登录状态…</p>
                ) : !user ? (
                  <EmptyPanel
                    title={
                      role === 'requester'
                        ? '登录后查看已发布任务'
                        : role === 'developer' || role === 'validator'
                          ? '登录后查看已领取任务'
                          : '登录后查看任务'
                    }
                    description={loginMyTasksEmptyDescription}
                  />
                ) : tasksLoading ? (
                  <p className="py-12 text-center text-sm text-white/45">加载任务列表…</p>
                ) : activeMyTasksList.length === 0 ? (
                  <EmptyPanel title={emptyMyTasksTitle} description={emptyMyTasksDescription} />
                ) : (
                  <ul className="space-y-3">
                    {activeMyTasksList.map((task) => (
                      <li key={task.id}>
                        <article className="rounded-xl border border-[#272725] bg-[#242424] p-4 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)]">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-1">
                              <h3 className="truncate text-base font-semibold text-white">{task.title}</h3>
                              <p className="text-xs text-white/45">
                                <span>{TASK_TYPE_LABEL[task.type] ?? task.type}</span>
                                <span className="mx-1.5 text-white/25">·</span>
                                <span>{TASK_STATUS_LABEL[task.status] ?? task.status}</span>
                                <span className="mx-1.5 text-white/25">·</span>
                                截止 {task.deadline}
                                <span className="mx-1.5 text-white/25">·</span>
                                赏金{' '}
                                <span className="font-medium text-white/70">
                                  ¥
                                  {Number.isFinite(task.bountyAmount)
                                    ? Number(task.bountyAmount).toLocaleString('zh-CN')
                                    : '—'}
                                </span>
                              </p>
                            </div>
                            <button
                              type="button"
                              className="shrink-0 rounded-lg bg-[#72e3ad] px-3 py-1.5 text-xs font-medium text-[#1c1c1c] transition-opacity hover:opacity-90"
                              onClick={() => onOpenTaskDetail?.(task.id)}
                            >
                              查看任务状态
                            </button>
                          </div>
                          <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-white/55">
                            {(task.description ?? '').trim() || '（暂无描述）'}
                          </p>
                          <p className="mt-2 font-mono text-[11px] text-white/30">{task.id}</p>
                        </article>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div
                role="tabpanel"
                aria-hidden={tab !== 'likes'}
                className={cn('h-full overflow-y-auto px-4 pb-8 pt-4 md:px-8 md:pb-10 md:pt-6', tab !== 'likes' && 'hidden')}
              >
                <header className="mb-4 border-b border-white/[0.06] pb-4">
                  <h2 className="text-xl font-semibold text-white">喜欢</h2>
                  <p className="mt-1 text-sm text-white/45">你喜欢的项目。</p>
                </header>
                <EmptyPanel title="这里还没有内容" description="去任务大厅收藏感兴趣的项目吧。" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
