'use client';

import {useCallback, useEffect, useState, type FormEvent, type ReactNode} from 'react';
import {FileUploadCard, type UploadedFile} from '@/components/ui/file-upload-card';
import {uploadAgentTaskReferenceFile} from '@/lib/agent-task-references/storage-client';
import {cn} from '@/lib/utils';
import {useOpenWorld} from '@/context/OpenWorldContext';
import type {QuestTask} from '@/types/openworld';

const SOLUTION_ATTACH_MAX_BYTES = 20 * 1024 * 1024;
const SOLUTION_ATTACH_EXT = /\.(pdf|doc|docx|md)$/i;
const SOLUTION_ATTACH_MAX_FILES = 10;

export type AgentTaskSolutionSubmitFormProps = {
  variant: 'devPortal' | 'card';
  /** 不展示任务选择，直接绑定该任务 */
  fixedTaskId?: string;
  /** 与 fixedTaskId 二选一：任务下拉 */
  taskOptions?: QuestTask[];
  /** 非受控下拉：初始选中（如 URL 预填） */
  initialTaskId?: string;
  /** 受控下拉：与 taskOptions 同时使用 */
  taskId?: string;
  onTaskIdChange?: (id: string) => void;
  onSuccess?: () => void;
  className?: string;
  /** 提交按钮文案 */
  submitLabel?: string;
  /** 表单顶部额外说明 */
  lead?: ReactNode;
};

function useFormStyles(variant: 'devPortal' | 'card') {
  const isPortal = variant === 'devPortal';
  return {
    label: cn('block text-xs', isPortal ? 'text-white/50' : 'text-muted-foreground'),
    labelStrong: cn(isPortal ? 'text-white/70' : 'text-foreground'),
    hint: cn('mt-1 text-[11px] leading-relaxed', isPortal ? 'text-white/40' : 'text-muted-foreground'),
    input: cn(
      'mt-1 w-full rounded-lg border px-3 py-2 text-sm',
      isPortal ? 'border-white/15 bg-black/40' : 'border-border bg-background text-foreground',
    ),
    textarea: cn(
      'mt-1 w-full rounded-lg border px-3 py-2 text-sm',
      isPortal ? 'border-white/15 bg-black/40' : 'border-border bg-background text-foreground',
    ),
    fileCardClass: isPortal
      ? 'border-white/15 bg-black/30 text-white shadow-none [&_.text-foreground]:text-white [&_.text-muted-foreground]:text-white/50 [&_.border-border]:border-white/15 [&_.bg-muted]:bg-white/10 [&_.bg-background]:bg-black/40'
      : undefined,
    submitBtn: cn(
      'rounded-xl px-5 py-2 text-sm font-semibold transition-opacity hover:opacity-90',
      isPortal ? 'bg-white text-black' : 'bg-primary text-primary-foreground',
    ),
    msg: cn('text-sm', isPortal ? 'text-white/70' : 'text-muted-foreground'),
    warn: cn('text-xs', isPortal ? 'text-amber-400/95' : 'text-amber-700 dark:text-amber-400'),
  };
}

export function AgentTaskSolutionSubmitForm({
  variant,
  fixedTaskId,
  taskOptions,
  initialTaskId,
  taskId: controlledTaskId,
  onTaskIdChange,
  onSuccess,
  className,
  submitLabel = '提交方案',
  lead,
}: AgentTaskSolutionSubmitFormProps) {
  const {submitSolution, sessionUid} = useOpenWorld();
  const S = useFormStyles(variant);

  const taskSelectControlled = Boolean(taskOptions?.length && onTaskIdChange);
  const [internalTaskId, setInternalTaskId] = useState('');
  const selectedTaskId = taskSelectControlled ? (controlledTaskId ?? '') : internalTaskId;
  const effectiveTaskId = (fixedTaskId ?? selectedTaskId).trim();

  const [agentHttpUrl, setAgentHttpUrl] = useState('');
  const [sourceRepoUrl, setSourceRepoUrl] = useState('');
  const [projectUrls, setProjectUrls] = useState('');
  const [supplementCoreFields, setSupplementCoreFields] = useState('');
  const [testAccount, setTestAccount] = useState('');
  const [testPassword, setTestPassword] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [onlineDocUrls, setOnlineDocUrls] = useState('');
  const [onlineDocAccessNote, setOnlineDocAccessNote] = useState('');
  const [solutionAttachFiles, setSolutionAttachFiles] = useState<UploadedFile[]>([]);
  const [solutionAttachError, setSolutionAttachError] = useState<string | null>(null);
  const [submitMsg, setSubmitMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectMode = !fixedTaskId && Boolean(taskOptions?.length);

  useEffect(() => {
    if (fixedTaskId || taskSelectControlled) return;
    if (initialTaskId && taskOptions?.some((t) => t.id === initialTaskId)) {
      setInternalTaskId(initialTaskId);
    }
  }, [fixedTaskId, initialTaskId, taskOptions, taskSelectControlled]);

  useEffect(() => {
    setAgentHttpUrl('');
    setSourceRepoUrl('');
    setProjectUrls('');
    setSupplementCoreFields('');
    setTestAccount('');
    setTestPassword('');
    setDeliveryNotes('');
    setOnlineDocUrls('');
    setOnlineDocAccessNote('');
    setSolutionAttachFiles([]);
    setSolutionAttachError(null);
    setSubmitMsg(null);
  }, [effectiveTaskId]);

  const handleSolutionAttachFilesChange = useCallback(
    (incoming: File[]) => {
      const file = incoming[0];
      if (!file) return;
      setSolutionAttachError(null);
      if (!sessionUid) {
        setSolutionAttachError('请先登录后再上传附件');
        return;
      }
      if (solutionAttachFiles.length >= SOLUTION_ATTACH_MAX_FILES) {
        setSolutionAttachError(`最多上传 ${SOLUTION_ATTACH_MAX_FILES} 个文件`);
        return;
      }
      if (file.size > SOLUTION_ATTACH_MAX_BYTES) {
        setSolutionAttachError('单文件不超过 20 MB');
        return;
      }
      if (!SOLUTION_ATTACH_EXT.test(file.name)) {
        setSolutionAttachError('仅支持 PDF、Word（.doc/.docx）或 Markdown（.md）');
        return;
      }
      const id = `${file.name}-${Date.now()}`;
      setSolutionAttachFiles((prev) => [
        ...prev,
        {id, file, progress: 100, status: 'completed' as const},
      ]);
    },
    [sessionUid, solutionAttachFiles.length],
  );

  const handleSolutionAttachRemove = useCallback((id: string) => {
    setSolutionAttachFiles((prev) => prev.filter((f) => f.id !== id));
    setSolutionAttachError(null);
  }, []);

  const requiredMark = (
    <span className="ml-0.5 font-semibold leading-none text-red-500" aria-hidden>
      *
    </span>
  );

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitMsg(null);
    setSolutionAttachError(null);
    const tid = effectiveTaskId;
    if (!tid) {
      setSubmitMsg(selectMode ? '请选择关联任务' : '任务无效');
      return;
    }
    setSubmitting(true);
    const uploaded: {path: string; fileName: string}[] = [];
    for (const slot of solutionAttachFiles) {
      if (slot.status !== 'completed') continue;
      const {path, error} = await uploadAgentTaskReferenceFile(slot.file);
      if (!path) {
        setSubmitMsg(error ?? '附件上传失败，请重试');
        setSubmitting(false);
        return;
      }
      uploaded.push({path, fileName: slot.file.name});
    }

    const ok = await submitSolution(tid, {
      agentHttpUrl,
      sourceRepoUrl,
      projectUrls,
      supplementCoreFields,
      testAccount,
      testPassword,
      deliveryNotes,
      onlineDocUrls,
      onlineDocAccessNote,
      attachmentFiles: uploaded,
    });
    setSubmitMsg(
      ok
        ? '已提交，任务进入待验收。'
        : '请选择你接单且处于开发中的任务，并填写完整必填项，或服务端同步失败。',
    );
    setSubmitting(false);
    if (ok) {
      onSuccess?.();
    }
  };

  return (
    <form onSubmit={(ev) => void onSubmit(ev)} className={cn('space-y-4', className)}>
      {lead}
      {selectMode ? (
        <label className={S.label}>
          <span className={S.labelStrong}>
            关联任务（仅你接单且处于开发中）
            {requiredMark}
          </span>
          <select
            required
            value={selectedTaskId}
            onChange={(e) => {
              if (taskSelectControlled) onTaskIdChange?.(e.target.value);
              else setInternalTaskId(e.target.value);
            }}
            className={S.input}
          >
            <option value="">请选择</option>
            {(taskOptions ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      <label className={S.label}>
        <span className={S.labelStrong}>
          Agent HTTP 入口
          {requiredMark}
        </span>
        <input
          required
          type="url"
          value={agentHttpUrl}
          onChange={(e) => setAgentHttpUrl(e.target.value)}
          className={S.input}
          placeholder="https://… 可调用的 Agent API 根地址或服务入口"
        />
      </label>
      <label className={S.label}>
        <span className={S.labelStrong}>
          源码仓库（GitHub / GitLab 等）
          {requiredMark}
        </span>
        <input
          required
          type="url"
          value={sourceRepoUrl}
          onChange={(e) => setSourceRepoUrl(e.target.value)}
          className={S.input}
          placeholder="https://github.com/org/repo"
        />
      </label>
      <label className={S.label}>
        <span className={S.labelStrong}>项目 / Demo 等其它链接（可选）</span>
        <p className={S.hint}>每行一条 https 地址（产品页、部署预览、Swagger 等），便于发单人一并打开。</p>
        <textarea
          rows={3}
          value={projectUrls}
          onChange={(e) => setProjectUrls(e.target.value)}
          className={S.textarea}
          placeholder={'https://demo.example.com\nhttps://docs.example.com/api'}
        />
      </label>
      <label className={S.label}>
        <span className={S.labelStrong}>
          补充核心字段
          {requiredMark}
        </span>
        <textarea
          required
          rows={4}
          value={supplementCoreFields}
          onChange={(e) => setSupplementCoreFields(e.target.value)}
          className={S.textarea}
          placeholder="鉴权方式、关键 API 路径、环境变量、回调地址、限流说明等，便于发单人快速理解与联调。"
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={S.label}>
          <span className={S.labelStrong}>
            测试账号
            {requiredMark}
          </span>
          <input
            required
            type="text"
            autoComplete="off"
            value={testAccount}
            onChange={(e) => setTestAccount(e.target.value)}
            className={S.input}
            placeholder="发单人登录验收使用的账号"
          />
        </label>
        <label className={S.label}>
          <span className={S.labelStrong}>
            测试密码
            {requiredMark}
          </span>
          <input
            required
            type="password"
            autoComplete="new-password"
            value={testPassword}
            onChange={(e) => setTestPassword(e.target.value)}
            className={S.input}
            placeholder="与测试账号配套"
          />
        </label>
      </div>
      <label className={S.label}>
        <span className={S.labelStrong}>
          交付说明
          {requiredMark}
        </span>
        <textarea
          required
          rows={4}
          value={deliveryNotes}
          onChange={(e) => setDeliveryNotes(e.target.value)}
          className={S.textarea}
          placeholder="简述本次交付做了什么、实现了需求文档 / 验收标准中的哪些条目，方便发单人对照验收。"
        />
      </label>
      <div className="space-y-2">
        <div className={S.label}>
          <span className={S.labelStrong}>附件（接口文档 / 使用说明，非必填）</span>
          <p className={S.hint}>
            支持本地上传 Markdown（.md）、PDF、Word；发单人可在任务详情中下载验收。若文档托管在语雀 / Notion
            等，请在下方填写「在线文档地址」及访问密码或权限说明。
          </p>
        </div>
        <FileUploadCard
          className={S.fileCardClass}
          compact
          files={solutionAttachFiles}
          onFilesChange={handleSolutionAttachFilesChange}
          onFileRemove={handleSolutionAttachRemove}
          disabled={!sessionUid}
          accept=".pdf,.doc,.docx,.md,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/markdown"
          multiple={false}
          maxFiles={SOLUTION_ATTACH_MAX_FILES}
          title="上传文档"
          subtitle="每次添加一个文件，可多次添加（最多 10 个）"
          formatsHint="PDF、Word、Markdown（.md），单文件 ≤ 20 MB"
          browseLabel="选择文件"
        />
        {solutionAttachError ? <p className={S.warn}>{solutionAttachError}</p> : null}
      </div>
      <label className={S.label}>
        <span className={S.labelStrong}>在线文档地址（可选）</span>
        <p className={S.hint}>
          每行一条 HTTPS 链接（语雀、Notion、Swagger、GitHub Pages 等）。若文档需密码或仅限组织访问，务必在下一栏写清。
        </p>
        <textarea
          rows={3}
          value={onlineDocUrls}
          onChange={(e) => setOnlineDocUrls(e.target.value)}
          className={S.textarea}
          placeholder="https://…"
        />
      </label>
      <label className={S.label}>
        <span className={S.labelStrong}>在线文档访问说明（可选）</span>
        <p className={S.hint}>
          填写查看密码、提取码、需用哪个账号登录，或与上一栏链接逐条对应（例如「第 1 条链接密码 xxx」）。无密码的公开文档可留空或写「公开访问」。
        </p>
        <textarea
          rows={3}
          value={onlineDocAccessNote}
          onChange={(e) => setOnlineDocAccessNote(e.target.value)}
          className={S.textarea}
          placeholder="例：语雀查看密码 Abc123；第 2 条为 Notion，需使用下方测试账号登录后访问。"
        />
      </label>
      {submitMsg ? <p className={S.msg}>{submitMsg}</p> : null}
      <button type="submit" disabled={submitting} className={cn(S.submitBtn, submitting && 'opacity-60')}>
        {submitting ? '提交中…' : submitLabel}
      </button>
    </form>
  );
}
