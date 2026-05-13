'use client';

import {
  Archive,
  Download,
  File,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Presentation,
  Video,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import {
  inferReferenceDisplayKind,
  referenceAttachmentDisplayName,
  referenceKindLabel,
  type ReferenceDisplayKind,
} from '@/lib/agent-task-references/reference-display';
import {getAgentTaskReferenceSignedUrlForTask} from '@/lib/agent-task-references/storage-client';
import {cn} from '@/lib/utils';
import type {QuestTaskReference} from '@/types/openworld';

function KindIcon({kind}: {kind: ReferenceDisplayKind}) {
  const muted = 'size-4 shrink-0 text-muted-foreground';
  switch (kind) {
    case 'image':
      return <ImageIcon className={muted} aria-hidden />;
    case 'video':
      return <Video className={muted} aria-hidden />;
    case 'pdf':
      return <FileText className="size-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden />;
    case 'word':
      return <FileText className={muted} aria-hidden />;
    case 'spreadsheet':
      return <FileSpreadsheet className={muted} aria-hidden />;
    case 'presentation':
      return <Presentation className={muted} aria-hidden />;
    case 'archive':
      return <Archive className={muted} aria-hidden />;
    default:
      return <File className={muted} aria-hidden />;
  }
}

function ReferenceAttachmentRow({
  taskId,
  attachment,
}: {
  taskId: string;
  attachment: QuestTaskReference;
}) {
  const kind = inferReferenceDisplayKind(attachment.fileName, attachment.path);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const displayName = referenceAttachmentDisplayName(attachment.fileName, attachment.path);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErr(null);
    setSignedUrl(null);
    void getAgentTaskReferenceSignedUrlForTask(taskId, attachment.path, 7200).then(({url, error}) => {
      if (cancelled) return;
      setLoading(false);
      if (error || !url) {
        setErr(error ?? '无法生成访问链接');
        setSignedUrl(null);
      } else {
        setSignedUrl(url);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [attachment.path, taskId]);

  const openSigned = () => {
    if (!signedUrl) return;
    window.open(signedUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <li className="rounded-lg border border-border bg-muted/20 px-3 py-3">
      <div className="flex gap-3">
        <div
          className={cn(
            'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted',
            kind === 'pdf' && 'bg-red-500/10 ring-1 ring-red-500/15 dark:bg-red-500/15 dark:ring-red-500/25',
          )}
        >
          <KindIcon kind={kind} />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium leading-snug text-foreground">{displayName}</span>
            <span
              className={cn(
                'inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold leading-none',
                kind === 'pdf'
                  ? 'border-red-500/25 bg-red-500/[0.09] uppercase tracking-wider text-red-800 dark:border-red-500/35 dark:bg-red-500/15 dark:text-red-300'
                  : 'border-border bg-background text-muted-foreground',
              )}
            >
              {referenceKindLabel(kind)}
            </span>
          </div>

          {loading ? (
            <p className="text-[11px] text-muted-foreground">正在准备预览与下载链接…</p>
          ) : null}
          {err ? (
            <p className="text-[11px] leading-relaxed text-destructive">
              {err}
              <span className="mt-1 block font-normal text-muted-foreground">
                若持续失败，请确认部署环境已配置 SUPABASE_SERVICE_ROLE_KEY（服务端签名）。
              </span>
            </p>
          ) : null}

          {!loading && signedUrl && kind === 'image' ? (
            <button
              type="button"
              onClick={openSigned}
              className="relative block w-full overflow-hidden rounded-md border border-border bg-background text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`在新标签页查看大图：${displayName}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- 私有桶签名 URL，非静态域名 */}
              <img
                src={signedUrl}
                alt={displayName}
                className="max-h-52 w-full object-contain"
              />
              <span className="absolute bottom-1 right-1 rounded bg-background/90 px-1.5 py-0.5 text-[10px] text-muted-foreground backdrop-blur">
                点击查看原图
              </span>
            </button>
          ) : null}

          {!loading && signedUrl && kind === 'video' ? (
            <video
              src={signedUrl}
              controls
              playsInline
              preload="metadata"
              className="max-h-56 w-full rounded-md border border-border bg-black"
              aria-label={displayName}
            />
          ) : null}

          {!loading &&
          signedUrl &&
          kind !== 'image' &&
          kind !== 'video' ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={openSigned}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                <Download className="size-3.5 shrink-0" aria-hidden />
                {kind === 'pdf' ? '在新标签页打开 PDF' : '下载或打开文件'}
              </button>
              <p className="w-full text-[10px] text-muted-foreground">
                Word / 表格 / 演示文稿等建议在浏览器或本地应用中打开。
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </li>
  );
}

export function QuestTaskReferenceAttachments({
  taskId,
  items,
}: {
  taskId: string;
  items: QuestTaskReference[];
}) {
  if (!items.length) return null;
  return (
    <ul className="space-y-3">
      {items.map((attachment) => (
        <ReferenceAttachmentRow key={attachment.path} taskId={taskId} attachment={attachment} />
      ))}
    </ul>
  );
}
