'use client';

import * as Dialog from '@radix-ui/react-dialog';
import {ArrowUpRight, Loader2, X} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {FileUploadCard, type UploadedFile} from '@/components/ui/file-upload-card';
import {uploadAgentTaskReferenceFile} from '@/lib/agent-task-references/storage-client';
import {resolveTaskPhaseSchedule} from '@/lib/taskPhaseSchedule';
import {cn} from '@/lib/utils';
import type {QuestTask} from '@/types/openworld';

const DRAFT_PREFIX = 'openworld.claimBidDraft.v1:';
const MAX_BYTES = 20 * 1024 * 1024;
const ACCEPT_EXT = /\.(pdf|doc|docx|md)$/i;

type DraftShape = {
  demoUrl: string;
  proposalName?: string;
  savedAt: string;
};

function draftKey(taskId: string) {
  return `${DRAFT_PREFIX}${taskId}`;
}

function recruitCountdownParts(task: QuestTask): {daysLeft: number | null; ended: boolean} {
  const schedule = resolveTaskPhaseSchedule(task);
  if (!schedule?.recruitDays) return {daysLeft: null, ended: false};
  const created = new Date(task.createdAt);
  if (Number.isNaN(created.getTime())) return {daysLeft: null, ended: false};
  const end = new Date(created);
  end.setUTCDate(end.getUTCDate() + schedule.recruitDays);
  const ms = end.getTime() - Date.now();
  if (ms <= 0) return {daysLeft: 0, ended: true};
  return {daysLeft: Math.ceil(ms / 86400000), ended: false};
}

export type QuestTaskClaimBidSheetProps = {
  task: QuestTask | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 计划书已上传至存储后调用，写入投标表 */
  onSubmitBid: (payload: {
    proposalPath: string;
    proposalFileName: string;
    demoUrl: string;
  }) => Promise<boolean>;
};

export function QuestTaskClaimBidSheet({task, open, onOpenChange, onSubmitBid}: QuestTaskClaimBidSheetProps) {
  const proposalUploadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [proposalFiles, setProposalFiles] = useState<UploadedFile[]>([]);
  const [demoUrl, setDemoUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSavedLabel, setLastSavedLabel] = useState<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearProposalUploadTimer = useCallback(() => {
    if (proposalUploadTimerRef.current) {
      clearInterval(proposalUploadTimerRef.current);
      proposalUploadTimerRef.current = null;
    }
  }, []);

  const resetForm = useCallback(() => {
    clearProposalUploadTimer();
    setProposalFiles([]);
    setDemoUrl('');
    setError(null);
    setLastSavedLabel(null);
  }, [clearProposalUploadTimer]);

  useEffect(() => {
    return () => clearProposalUploadTimer();
  }, [clearProposalUploadTimer]);

  useEffect(() => {
    if (!open || !task) return;
    resetForm();
    try {
      const raw = localStorage.getItem(draftKey(task.id));
      if (!raw) return;
      const d = JSON.parse(raw) as DraftShape;
      if (typeof d.demoUrl === 'string') setDemoUrl(d.demoUrl);
    } catch {
      /* ignore */
    }
  }, [open, task?.id, resetForm, task]);

  const proposalDraftName =
    proposalFiles[0]?.status === 'completed' ? proposalFiles[0].file.name : undefined;

  useEffect(() => {
    if (!open || !task) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      try {
        const payload: DraftShape = {
          demoUrl: demoUrl.trim(),
          proposalName: proposalDraftName,
          savedAt: new Date().toISOString(),
        };
        localStorage.setItem(draftKey(task.id), JSON.stringify(payload));
        setLastSavedLabel('已自动保存');
      } catch {
        setLastSavedLabel(null);
      }
    }, 600);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [open, task, demoUrl, proposalDraftName]);

  const handleProposalFilesChange = useCallback(
    (files: File[]) => {
      if (submitting) return;
      const file = files[0];
      if (!file) return;
      setError(null);
      if (file.size > MAX_BYTES) {
        setError('文件超过 20 MB 上限');
        return;
      }
      if (!ACCEPT_EXT.test(file.name)) {
        setError('仅支持 PDF、Word（.doc/.docx）或 Markdown（.md）');
        return;
      }
      clearProposalUploadTimer();
      const id = `${file.name}-${Date.now()}`;
      setProposalFiles([{id, file, progress: 0, status: 'uploading'}]);
      let progress = 0;
      proposalUploadTimerRef.current = setInterval(() => {
        progress = Math.min(progress + 22, 100);
        const status: UploadedFile['status'] = progress >= 100 ? 'completed' : 'uploading';
        setProposalFiles([{id, file, progress, status}]);
        if (progress >= 100 && proposalUploadTimerRef.current) {
          clearInterval(proposalUploadTimerRef.current);
          proposalUploadTimerRef.current = null;
        }
      }, 110);
    },
    [clearProposalUploadTimer, submitting],
  );

  const handleProposalRemove = useCallback(
    (id: string) => {
      clearProposalUploadTimer();
      setProposalFiles((prev) => prev.filter((f) => f.id !== id));
      setError(null);
    },
    [clearProposalUploadTimer],
  );

  const recruit = useMemo(() => (task ? recruitCountdownParts(task) : {daysLeft: null, ended: false}), [task]);

  const competitionLine = useMemo(() => {
    if (!task) return '—';
    const n = task.claimedDeveloperCount ?? 0;
    return n > 0 ? `已有 ${n} 人进入接单流程` : '招募开放中，欢迎投递';
  }, [task]);

  const handleSubmit = async () => {
    if (!task) return;
    setError(null);
    const done = proposalFiles.length === 1 && proposalFiles[0].status === 'completed';
    if (!done) {
      setError('请上传投标计划书并等待处理完成');
      return;
    }
    setSubmitting(true);
    try {
      const file = proposalFiles[0].file;
      const {path, error: upErr} = await uploadAgentTaskReferenceFile(file);
      if (!path) {
        setError(upErr ?? '计划书上传失败');
        return;
      }
      const ok = await onSubmitBid({
        proposalPath: path,
        proposalFileName: file.name,
        demoUrl: demoUrl.trim(),
      });
      if (ok) {
        try {
          localStorage.removeItem(draftKey(task.id));
        } catch {
          /* ignore */
        }
        onOpenChange(false);
        resetForm();
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!task) return null;

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next && submitting) return;
        onOpenChange(next);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[218] bg-background/60 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          className={cn(
            'fixed z-[220] flex h-[100dvh] w-full max-w-[min(100vw,440px)] flex-col border-l border-border bg-card shadow-2xl outline-none',
            'right-0 top-0 transition-transform duration-300 ease-out',
            'data-[state=open]:translate-x-0 data-[state=closed]:translate-x-full',
            'data-[state=open]:animate-in data-[state=closed]:animate-out',
          )}
        >
          <Dialog.Title className="sr-only">投标</Dialog.Title>
          <Dialog.Description className="sr-only">
            招募期内提交投标计划书与可选 Demo 链接，提交后写入投标记录；由发布方在任务详情中审核。
          </Dialog.Description>

          <header className="shrink-0 border-b border-border px-5 pb-4 pt-5 pr-14">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-xl font-bold tracking-tight text-foreground">投标</h2>
              <Dialog.Close
                type="button"
                disabled={submitting}
                className="absolute right-4 top-4 rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
                aria-label="关闭"
              >
                <X className="size-5" />
              </Dialog.Close>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted-foreground">
              <span>
                {recruit.daysLeft === null
                  ? '招募周期见任务详情'
                  : recruit.ended
                    ? '招募期已结束或即将截止'
                    : `招募截止还剩 ${recruit.daysLeft} 天`}
              </span>
              <span className="hidden text-border sm:inline" aria-hidden>
                |
              </span>
              <span>{competitionLine}</span>
              <span className="hidden text-border sm:inline" aria-hidden>
                |
              </span>
              <span className="font-medium text-foreground">仅 1 人中标</span>
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            <div className="rounded-xl border border-border bg-muted/30 p-4 text-xs leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">竞标制 · 仅 1 人中标</p>
              <p className="mt-1">
                雇主会在招募结束后从投标材料中选定最合适的 1 位开发者。未中标不产生平台费用。提交后生成投标记录；发布方在任务详情中「同意」后任务进入开发中。
              </p>
            </div>

            <div className="mt-6 space-y-2">
              <div className="flex items-baseline gap-1">
                <span className="text-sm font-semibold text-foreground">投标计划书</span>
                <span className="text-destructive">*</span>
              </div>
              <FileUploadCard
                compact
                disabled={submitting}
                className="max-w-none shadow-none"
                multiple={false}
                maxFiles={1}
                accept=".pdf,.doc,.docx,.md,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/markdown"
                title="上传投标计划书"
                subtitle="选择文件或拖拽到此处（本地模拟上传进度）"
                formatsHint="PDF · Word · Markdown · 最大 20 MB。"
                browseLabel="浏览文件"
                files={proposalFiles}
                onFilesChange={handleProposalFilesChange}
                onFileRemove={handleProposalRemove}
              />
              {error ? <p className="text-[12px] text-destructive">{error}</p> : null}
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                建议包含：对任务的理解 / 技术方案 / 排期估算
              </p>
            </div>

            <div className="mt-8 space-y-2">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-sm font-semibold text-foreground">Demo 体验链接</span>
                <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground ring-1 ring-border">
                  推荐 · 大幅提升中标率
                </span>
              </div>
              <input
                type="url"
                value={demoUrl}
                disabled={submitting}
                onChange={(e) => setDemoUrl(e.target.value)}
                placeholder="https://…（Agent 链接 / 视频 / GitHub）"
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none ring-primary/30 placeholder:text-muted-foreground focus:border-primary focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>
          </div>

          <footer className="shrink-0 border-t border-border bg-card px-5 py-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-[11px] text-muted-foreground">{lastSavedLabel ?? '\u00a0'}</span>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Dialog.Close asChild>
                <button
                  type="button"
                  disabled={submitting}
                  className="rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted disabled:pointer-events-none disabled:opacity-40"
                >
                  取消
                </button>
              </Dialog.Close>
              <button
                type="button"
                disabled={submitting}
                aria-busy={submitting}
                onClick={() => void handleSubmit()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:pointer-events-none disabled:opacity-70"
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
                    提交中…
                  </>
                ) : (
                  <>
                    提交投标
                    <ArrowUpRight className="size-4 opacity-90" aria-hidden />
                  </>
                )}
              </button>
            </div>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
