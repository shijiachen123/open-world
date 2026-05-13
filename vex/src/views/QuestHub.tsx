'use client';

import {useRouter, useSearchParams} from 'next/navigation';
import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import QuestHubHeroCarousel from '../components/QuestHubHeroCarousel';
import QuestHubSpotlightColumns from '../components/QuestHubSpotlightColumns';
import {QuestHubSpotlightSkeleton} from '../components/quest-hub/QuestHubSpotlightSkeleton';
import {QuestHubTaskGridSkeleton} from '../components/quest-hub/QuestHubTaskGridSkeleton';
import {QuestHubTaskCard} from '../components/QuestHubTaskCard';
import {AgentTaskPublishForm} from '../components/quest-hub/AgentTaskPublishForm';
import {QuestTaskClaimBidSheet} from '../components/quest-hub/QuestTaskClaimBidSheet';
import {QuestTaskDetailModal} from '../components/quest-hub/QuestTaskDetailModal';
import {WorkspaceModal} from '../components/quest-hub/WorkspaceModal';
import {useOpenWorld} from '../context/OpenWorldContext';
import type {QuestTask} from '../types/openworld';

export default function QuestHub() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const detailTaskId = searchParams.get('task');
  const {tasks, tasksLoading, claimTask, canPublish, canClaim, submitAgentTaskBid} = useOpenWorld();
  const [modal, setModal] = useState(false);
  const [workspaceEntry, setWorkspaceEntry] = useState<'published' | 'assigned' | null>(null);
  const [claimBidTask, setClaimBidTask] = useState<QuestTask | null>(null);
  const publishParamHandledRef = useRef(false);

  /** 从导航栏带 ?publish=1 进入时打开弹窗；延迟清 query，避免与路由更新竞态导致弹窗一闪即关 */
  useLayoutEffect(() => {
    if (searchParams.get('publish') !== '1' || !canPublish) {
      publishParamHandledRef.current = false;
      return;
    }
    if (publishParamHandledRef.current) return;
    publishParamHandledRef.current = true;
    setWorkspaceEntry(null);
    setModal(true);
    const id = window.requestAnimationFrame(() => {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('publish') !== '1') return;
      sp.delete('publish');
      const q = sp.toString();
      const path = window.location.pathname;
      router.replace(q ? `${path}?${q}` : path, {scroll: false});
    });
    return () => window.cancelAnimationFrame(id);
  }, [searchParams, canPublish, router]);

  const detailTask = useMemo(
    () => (detailTaskId ? tasks.find((t) => t.id === detailTaskId) ?? null : null),
    [tasks, detailTaskId],
  );

  const openTaskDetail = useCallback(
    (taskId: string) => {
      const sp = new URLSearchParams(searchParams.toString());
      sp.set('task', taskId);
      router.push(`/quest-hub?${sp.toString()}`, {scroll: false});
    },
    [router, searchParams],
  );

  const closeTaskDetail = useCallback(() => {
    const sp = new URLSearchParams(searchParams.toString());
    sp.delete('task');
    const q = sp.toString();
    router.push(q ? `/quest-hub?${q}` : '/quest-hub', {scroll: false});
  }, [router, searchParams]);

  const openClaimBid = useCallback((t: QuestTask) => {
    setClaimBidTask(t);
  }, []);

  const handleBidSheetSubmit = useCallback(
    async (payload: {proposalPath: string; proposalFileName: string; demoUrl: string}) => {
      if (!claimBidTask) return false;
      const {bidId, error} = await submitAgentTaskBid(claimBidTask.id, payload);
      if (error || !bidId) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('openworld:toast', {detail: {title: error ?? '投标提交失败'}}),
          );
        }
        return false;
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('openworld:toast', {detail: {title: '投标已提交'}}));
      }
      setClaimBidTask(null);
      return true;
    },
    [claimBidTask, submitAgentTaskBid],
  );

  useEffect(() => {
    if (!detailTaskId) return;
    if (!tasks.some((t) => t.id === detailTaskId)) {
      const sp = new URLSearchParams(searchParams.toString());
      sp.delete('task');
      const q = sp.toString();
      router.replace(q ? `/quest-hub?${q}` : '/quest-hub', {scroll: false});
    }
  }, [detailTaskId, tasks, router, searchParams]);

  /** 用户菜单「我发布的任务 / 我接的任务」：?workspace= 或旧版 ?view= 打开工作区「我的任务」 */
  useEffect(() => {
    const w = searchParams.get('workspace');
    const v = searchParams.get('view');
    const seg =
      w === 'published' || w === 'assigned'
        ? w
        : v === 'published' || v === 'assigned'
          ? (v as 'published' | 'assigned')
          : null;
    if (seg !== 'published' && seg !== 'assigned') return;
    setWorkspaceEntry(seg);
    setModal(true);
    const sp = new URLSearchParams(searchParams.toString());
    sp.delete('workspace');
    sp.delete('view');
    const q = sp.toString();
    router.replace(q ? `/quest-hub?${q}` : '/quest-hub', {scroll: false});
  }, [searchParams, router]);

  useEffect(() => {
    const hash = typeof window !== 'undefined' ? window.location.hash.slice(1) : '';
    if (!hash.startsWith('quest-task-')) return;
    const t = window.setTimeout(() => {
      document.getElementById(hash)?.scrollIntoView({behavior: 'smooth', block: 'start'});
    }, 100);
    return () => window.clearTimeout(t);
  }, [tasks]);

  const closeWorkspace = useCallback(() => {
    setModal(false);
    setWorkspaceEntry(null);
  }, []);

  return (
    <div className="space-y-8">
      <>
        <QuestHubHeroCarousel />
        {tasksLoading ? (
          <QuestHubSpotlightSkeleton />
        ) : (
          <QuestHubSpotlightColumns tasks={tasks} onSelectTask={openTaskDetail} />
        )}
      </>

      <h2 className="text-lg font-medium tracking-tight text-foreground">全部任务</h2>

      {tasksLoading ? (
        <QuestHubTaskGridSkeleton />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {tasks.map((t) => (
            <QuestHubTaskCard
              key={t.id}
              task={t}
              onClaim={claimTask}
              onBeginClaimBid={openClaimBid}
              onOpenDetail={openTaskDetail}
            />
          ))}
        </div>
      )}

      {!tasksLoading && tasks.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground">暂无任务。</p>
      ) : null}

      <QuestTaskDetailModal
        task={detailTask}
        open={Boolean(detailTaskId && detailTask)}
        onClose={closeTaskDetail}
        canClaim={canClaim}
        onClaim={claimTask}
        onBeginClaimBid={openClaimBid}
      />

      <QuestTaskClaimBidSheet
        task={claimBidTask}
        open={claimBidTask !== null}
        onOpenChange={(next) => {
          if (!next) setClaimBidTask(null);
        }}
        onSubmitBid={handleBidSheetSubmit}
      />

      <WorkspaceModal
        open={modal}
        onClose={closeWorkspace}
        workspaceEntry={workspaceEntry}
        publishSlot={<AgentTaskPublishForm onClose={closeWorkspace} />}
        onOpenTaskDetail={(taskId) => {
          closeWorkspace();
          openTaskDetail(taskId);
        }}
      />
    </div>
  );
}
