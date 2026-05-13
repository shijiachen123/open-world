'use client';

import {FileText, Loader2, Plus, Upload, X} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
} from 'react';

import {useOpenWorld} from '@/context/OpenWorldContext';
import type {PublishTaskInput} from '@/types/openworld';

import {uploadAgentTaskCoverImage} from '@/lib/agent-task-covers/storage-client';
import {
  deleteAgentTaskReferencePaths,
  getAgentTaskReferenceSignedUrl,
  uploadAgentTaskReferenceFile,
} from '@/lib/agent-task-references/storage-client';

import {
  deleteAgentTaskDraftRow,
  upsertAgentTaskDraft,
  listAgentTaskDraftRows,
  getAgentTaskDraftRow,
} from '@/lib/agent-task-drafts/supabase-client';

import {getSupabaseBrowserClient} from '@/lib/supabase/client';

import {
  AGENT_TASK_CATEGORIES,
  AGENT_TASK_DRAFT_SAVED_EVENT,
  DEVELOPER_THRESHOLD_OPTIONS,
  LLM_MODEL_OPTIONS,
  MAX_BIDDER_OPTIONS,
  sanitizeAgentTaskDraftPayload,
  TIMELINE_PRESETS,
  WORKSPACE_LOAD_AGENT_TASK_DRAFT_EVENT,
  type AgentTaskDraftPayload,
} from './agent-task-publish-constants';

const field =
  'mt-1.5 w-full rounded-[10px] border border-[#272725] bg-[#242424] px-3 py-2.5 text-sm text-white placeholder:text-white/35 outline-none focus-visible:border-[#72e3ad]/50 focus-visible:ring-1 focus-visible:ring-[#72e3ad]/30';

const labelCls = 'text-[13px] font-medium text-white/85';

function addDays(d: Date, days: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + days);
  return x;
}

function formatCnDeadline(totalDays: number): string {
  const end = addDays(new Date(), totalDays);
  const m = end.getMonth() + 1;
  const day = end.getDate();
  return `${m} 月 ${day} 日`;
}

function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const MAX_REF_ATTACHMENTS = 20;

type RefUploadStatus = 'uploading' | 'uploaded' | 'error';

type RefAttachmentItem = {
  id: string;
  fileName: string;
  size: number;
  mimeType: string;
  kind: 'image' | 'pdf' | 'file';
  previewUrl: string | null;
  localFile?: File;
  storagePath: string | null;
  uploadStatus: RefUploadStatus;
  uploadError?: string;
};

function classifyRefMeta(fileName: string, mime: string): RefAttachmentItem['kind'] {
  const m = mime;
  if (m.startsWith('image/')) return 'image';
  if (m === 'application/pdf') return 'pdf';
  const n = fileName.toLowerCase();
  if (/\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(n)) return 'image';
  if (n.endsWith('.pdf')) return 'pdf';
  return 'file';
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** 按标签文案稳定哈希映射渐变（同一标签始终同色，避免每次渲染乱跳） */
function skillTagGradient(label: string): string {
  const gradients = [
    'linear-gradient(135deg, rgb(28,74,110) 0%, rgb(45,122,140) 52%, rgb(17,64,64) 100%)',
    'linear-gradient(135deg, rgb(74,28,94) 0%, rgb(107,61,138) 52%, rgb(48,24,72) 100%)',
    'linear-gradient(135deg, rgb(28,90,58) 0%, rgb(45,140,98) 52%, rgb(20,56,48) 100%)',
    'linear-gradient(135deg, rgb(110,60,28) 0%, rgb(168,100,40) 52%, rgb(72,40,20) 100%)',
    'linear-gradient(135deg, rgb(28,52,110) 0%, rgb(50,90,168) 52%, rgb(24,32,72) 100%)',
    'linear-gradient(135deg, rgb(90,28,70) 0%, rgb(140,50,90) 52%, rgb(56,20,48) 100%)',
    'linear-gradient(135deg, rgb(20,72,90) 0%, rgb(40,120,130) 52%, rgb(16,48,56) 100%)',
    'linear-gradient(135deg, rgb(70,50,120) 0%, rgb(100,70,160) 52%, rgb(40,28,80) 100%)',
    'linear-gradient(135deg, rgb(32,90,72) 0%, rgb(55,140,115) 52%, rgb(22,56,48) 100%)',
    'linear-gradient(135deg, rgb(120,40,48) 0%, rgb(168,70,80) 52%, rgb(72,28,36) 100%)',
    'linear-gradient(135deg, rgb(40,88,110) 0%, rgb(62,130,168) 52%, rgb(28,52,72) 100%)',
    'linear-gradient(135deg, rgb(88,68,28) 0%, rgb(140,110,45) 52%, rgb(56,44,22) 100%)',
    'linear-gradient(135deg, rgb(36,52,92) 0%, rgb(72,108,168) 52%, rgb(28,36,64) 100%)',
    'linear-gradient(135deg, rgb(52,36,92) 0%, rgb(92,68,168) 52%, rgb(36,28,64) 100%)',
  ];
  let h = 2166136261;
  for (let i = 0; i < label.length; i++) {
    h ^= label.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return gradients[Math.abs(h) % gradients.length]!;
}

function pushAgentToast(title: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('openworld:toast', {detail: {title}}));
}

export function AgentTaskPublishForm({onClose}: {onClose: () => void}) {
  const {publishTask} = useOpenWorld();
  const [categoryId, setCategoryId] = useState(AGENT_TASK_CATEGORIES[0]?.id ?? 'workflow');
  const [title, setTitle] = useState('');
  const [llmModel, setLlmModel] = useState<string>(LLM_MODEL_OPTIONS[0]);
  const [description, setDescription] = useState('');
  const [acceptanceItems, setAcceptanceItems] = useState<string[]>(['']);
  const [bountyAmount, setBountyAmount] = useState<number>(8000);
  const [recruitDays, setRecruitDays] = useState(7);
  const [devDays, setDevDays] = useState(18);
  const [acceptDays, setAcceptDays] = useState(3);
  const [maxBidders, setMaxBidders] = useState<string>(MAX_BIDDER_OPTIONS[1]);
  const [developerThreshold, setDeveloperThreshold] = useState<string>(DEVELOPER_THRESHOLD_OPTIONS[0]);
  const [skillTags, setSkillTags] = useState<string[]>(['飞书 API']);
  const [tagDraft, setTagDraft] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [publishSubmitting, setPublishSubmitting] = useState(false);
  const publishInFlightRef = useRef(false);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  /** 当前编辑对应的云端草稿 id；新建未保存过则为 null */
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const refMaterialsInputRef = useRef<HTMLInputElement>(null);
  /** object URLs registered for teardown */
  const refBlobUrlsRef = useRef(new Set<string>());
  const [refAttachments, setRefAttachments] = useState<RefAttachmentItem[]>([]);
  /** Mirrors latest attachments so file-picker handlers avoid stale closure / Strict Mode double-updater issues */
  const refAttachmentsMirrorRef = useRef<RefAttachmentItem[]>([]);
  refAttachmentsMirrorRef.current = refAttachments;

  const coverFileInputRef = useRef<HTMLInputElement>(null);
  /** 本地选中文件预览（blob:）；已上传的封面用 coverPublicUrl */
  const [coverBlobPreview, setCoverBlobPreview] = useState<string | null>(null);
  const [coverPublicUrl, setCoverPublicUrl] = useState<string | null>(null);
  const [coverPendingFile, setCoverPendingFile] = useState<File | null>(null);

  const revokeCoverBlobPreview = useCallback(() => {
    setCoverBlobPreview((prev) => {
      if (prev) {
        URL.revokeObjectURL(prev);
        refBlobUrlsRef.current.delete(prev);
      }
      return null;
    });
  }, []);

  const revokeBlobUrl = useCallback((url: string | null | undefined) => {
    if (!url) return;
    URL.revokeObjectURL(url);
    refBlobUrlsRef.current.delete(url);
  }, []);

  useEffect(
    () => () => {
      [...refBlobUrlsRef.current].forEach((u) => URL.revokeObjectURL(u));
      refBlobUrlsRef.current.clear();
    },
    [],
  );

  const applyPayloadToForm = useCallback((d: Partial<AgentTaskDraftPayload>) => {
    if (d.title != null) setTitle(d.title);
    if (d.categoryId) setCategoryId(d.categoryId);
    if (d.llmModel) setLlmModel(d.llmModel);
    if (d.description != null) setDescription(d.description);
    if (d.acceptanceItems?.length) setAcceptanceItems(d.acceptanceItems);
    if (d.bountyAmount != null) setBountyAmount(d.bountyAmount);
    if (d.recruitDays != null) setRecruitDays(d.recruitDays);
    if (d.devDays != null) setDevDays(d.devDays);
    if (d.acceptDays != null) setAcceptDays(d.acceptDays);
    if (d.maxBidders) setMaxBidders(d.maxBidders);
    if (d.developerThreshold) setDeveloperThreshold(d.developerThreshold);
    if (d.skillTags?.length) setSkillTags(d.skillTags);
    revokeCoverBlobPreview();
    setCoverPendingFile(null);
    if (d.coverImageUrl != null) {
      const u = typeof d.coverImageUrl === 'string' ? d.coverImageUrl.trim() : '';
      setCoverPublicUrl(u || null);
    } else {
      setCoverPublicUrl(null);
    }
    setDraftNotice(null);
  }, [revokeCoverBlobPreview]);

  const hydrateReferencesFromDraft = useCallback(async (refs: NonNullable<AgentTaskDraftPayload['referenceAttachments']>) => {
    const items: RefAttachmentItem[] = [];
    for (const r of refs) {
      const kind = classifyRefMeta(r.fileName, r.mimeType ?? '');
      const {url, error} = await getAgentTaskReferenceSignedUrl(r.path, 7200);
      items.push({
        id: crypto.randomUUID(),
        fileName: r.fileName,
        size: r.size ?? 0,
        mimeType: r.mimeType ?? '',
        kind,
        previewUrl: url,
        storagePath: r.path,
        uploadStatus: 'uploaded',
        uploadError: error ?? undefined,
      });
    }
    refAttachmentsMirrorRef.current = items;
    setRefAttachments(items);
  }, []);

  const loadDraftById = useCallback(
    async (id: string) => {
      const {row, error} = await getAgentTaskDraftRow(id);
      if (error === 'not_signed_in') {
        pushAgentToast('请先登录后再打开草稿');
        return;
      }
      if (error) {
        pushAgentToast(`载入草稿失败：${error}`);
        return;
      }
      if (!row) {
        pushAgentToast('草稿不存在或无权访问');
        return;
      }

      refAttachmentsMirrorRef.current.forEach((a) => {
        if (a.previewUrl?.startsWith('blob:')) revokeBlobUrl(a.previewUrl);
      });
      refAttachmentsMirrorRef.current = [];
      setRefAttachments([]);

      applyPayloadToForm(row.payload);
      setActiveDraftId(row.id);
      if (row.payload.referenceAttachments?.length) {
        await hydrateReferencesFromDraft(row.payload.referenceAttachments);
      }
      pushAgentToast('草稿已载入当前表单');
    },
    [applyPayloadToForm, hydrateReferencesFromDraft, revokeBlobUrl],
  );

  const applyLatestDraft = useCallback(async () => {
    const {rows, error} = await listAgentTaskDraftRows();
    if (error === 'not_signed_in') {
      pushAgentToast('请先登录后再载入云端草稿');
      return;
    }
    if (error) {
      pushAgentToast(`载入失败：${error}`);
      return;
    }
    if (!rows.length) {
      pushAgentToast('暂无已保存的草稿');
      return;
    }
    await loadDraftById(rows[0].id);
  }, [loadDraftById]);

  useEffect(() => {
    const onLoad = (e: Event) => {
      const draftId = (e as CustomEvent<{draftId?: string}>).detail?.draftId;
      if (!draftId) return;
      void loadDraftById(draftId);
    };
    window.addEventListener(WORKSPACE_LOAD_AGENT_TASK_DRAFT_EVENT, onLoad);
    return () => window.removeEventListener(WORKSPACE_LOAD_AGENT_TASK_DRAFT_EVENT, onLoad);
  }, [loadDraftById]);

  const totalDays = recruitDays + devDays + acceptDays;
  const deadlineDate = useMemo(() => addDays(new Date(), totalDays), [totalDays]);
  const deadlineISO = useMemo(() => toISODate(deadlineDate), [deadlineDate]);

  const platformFee = useMemo(() => Math.round(bountyAmount * 0.08), [bountyAmount]);
  const developerReceives = Math.max(0, bountyAmount - platformFee);

  const categoryMeta = AGENT_TASK_CATEGORIES.find((c) => c.id === categoryId)!;

  const addAcceptanceRow = () => setAcceptanceItems((prev) => [...prev, '']);
  const updateAcceptance = (i: number, v: string) =>
    setAcceptanceItems((prev) => prev.map((x, j) => (j === i ? v : x)));
  const removeAcceptance = (i: number) =>
    setAcceptanceItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, j) => j !== i)));

  const addTag = () => {
    const t = tagDraft.trim();
    if (!t || skillTags.includes(t)) return;
    setSkillTags((s) => [...s, t]);
    setTagDraft('');
  };

  const onTagKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' && e.key !== ',') return;
    // 中文输入法选词期间避免把 Enter 当成「添加标签」或触发表单提交
    if (e.nativeEvent.isComposing) return;
    e.preventDefault();
    e.stopPropagation();
    addTag();
  };

  const onTagBlur = () => {
    addTag();
  };

  const onRefMaterialsChange = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const raw = input.files;
    if (!raw?.length) return;
    const files = Array.from(raw);
    input.value = '';

    void (async () => {
      let supabase;
      try {
        supabase = getSupabaseBrowserClient();
      } catch {
        pushAgentToast('未配置 Supabase，无法上传到云端存储');
        return;
      }
      const {
        data: {user},
      } = await supabase.auth.getUser();
      if (!user) {
        pushAgentToast('请先登录后再上传招标计划书（将保存到你的 Supabase Storage）');
        return;
      }

      const prev = refAttachmentsMirrorRef.current;
      const room = MAX_REF_ATTACHMENTS - prev.length;
      if (room <= 0) {
        pushAgentToast(`已达 ${MAX_REF_ATTACHMENTS} 个文件上限，请先移除后再添加`);
        return;
      }

      const list = files.slice(0, room);
      const placeholders: RefAttachmentItem[] = list.map((file) => {
        const kind = classifyRefMeta(file.name, file.type);
        const previewUrl = URL.createObjectURL(file);
        refBlobUrlsRef.current.add(previewUrl);
        return {
          id: crypto.randomUUID(),
          fileName: file.name,
          size: file.size,
          mimeType: file.type || 'application/octet-stream',
          kind,
          previewUrl,
          localFile: file,
          storagePath: null,
          uploadStatus: 'uploading',
        };
      });

      const next = [...prev, ...placeholders];
      refAttachmentsMirrorRef.current = next;
      setRefAttachments(next);

      const truncated = files.length > list.length;
      pushAgentToast(
        truncated
          ? `已添加 ${list.length} 个文件并开始上传云端（已达上限 ${MAX_REF_ATTACHMENTS}）`
          : `已添加 ${list.length} 个文件，正在上传到云端…`,
      );

      await Promise.all(
        placeholders.map(async (ph, i) => {
          const file = list[i]!;
          const {path, error} = await uploadAgentTaskReferenceFile(file);
          setRefAttachments((prevItems) => {
            const mapped = prevItems.map((it) =>
              it.id === ph.id
                ? error
                  ? {...it, uploadStatus: 'error' as const, uploadError: error}
                  : {...it, storagePath: path, uploadStatus: 'uploaded' as const}
                : it,
            );
            refAttachmentsMirrorRef.current = mapped;
            return mapped;
          });
          if (error && error !== 'not_signed_in') {
            pushAgentToast(`${file.name} 上传失败：${error}`);
          }
        }),
      );
    })();
  };

  const removeRefAttachment = (id: string) => {
    const prev = refAttachmentsMirrorRef.current;
    const target = prev.find((x) => x.id === id);
    if (!target) return;
    if (target.previewUrl?.startsWith('blob:')) revokeBlobUrl(target.previewUrl);
    const path = target.storagePath;
    const next = prev.filter((x) => x.id !== id);
    refAttachmentsMirrorRef.current = next;
    setRefAttachments(next);
    if (path) {
      void deleteAgentTaskReferencePaths([path]).then(({error}) => {
        if (error && error !== 'not_signed_in') pushAgentToast(`已从列表移除；云端删除未完成：${error}`);
      });
    }
  };

  const flushCoverUpload = useCallback(async (): Promise<{url: string | null; error: string | null}> => {
    if (!coverPendingFile) {
      return {url: coverPublicUrl, error: null};
    }
    const {publicUrl, error} = await uploadAgentTaskCoverImage(coverPendingFile);
    if (error || !publicUrl) {
      return {url: null, error: error ?? '封面上传失败'};
    }
    revokeCoverBlobPreview();
    setCoverPendingFile(null);
    setCoverPublicUrl(publicUrl);
    return {url: publicUrl, error: null};
  }, [coverPendingFile, coverPublicUrl, revokeCoverBlobPreview]);

  const onCoverImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    revokeCoverBlobPreview();
    const url = URL.createObjectURL(file);
    refBlobUrlsRef.current.add(url);
    setCoverBlobPreview(url);
    setCoverPendingFile(file);
  };

  const clearCoverImage = () => {
    revokeCoverBlobPreview();
    setCoverPendingFile(null);
    setCoverPublicUrl(null);
    if (coverFileInputRef.current) coverFileInputRef.current.value = '';
  };

  const persistDraft = async () => {
    try {
      if (refAttachments.some((a) => a.uploadStatus === 'uploading')) {
        pushAgentToast('请等待招标计划书上传完成后再保存草稿');
        return;
      }
      const {url: coverFinalUrl, error: coverUploadErr} = await flushCoverUpload();
      if (coverUploadErr) {
        pushAgentToast(
          coverUploadErr === 'not_signed_in' ? '请先登录后再上传任务封面' : coverUploadErr,
        );
        return;
      }
      const payload = sanitizeAgentTaskDraftPayload({
        title,
        categoryId,
        llmModel,
        description,
        acceptanceItems,
        bountyAmount,
        recruitDays,
        devDays,
        acceptDays,
        maxBidders,
        developerThreshold,
        skillTags,
        coverImageUrl: coverFinalUrl ?? undefined,
        referenceAttachments: refAttachments
          .filter((a) => a.uploadStatus === 'uploaded' && a.storagePath)
          .map((a) => ({
            path: a.storagePath!,
            fileName: a.fileName,
            mimeType: a.mimeType,
            size: a.size,
          })),
      });
      const {id, error} = await upsertAgentTaskDraft({draftId: activeDraftId, payload});
      if (error === 'not_signed_in') {
        setDraftNotice(null);
        pushAgentToast('请先登录后再保存草稿（将同步到你的账号）');
        return;
      }
      if (error) {
        setDraftNotice(null);
        const missingTable =
          /relation|does not exist|schema cache|agent_task_drafts|PGRST205/i.test(error);
        const missingBucket =
          /Bucket not found|agent-task-references|agent-task-covers|403|InvalidBucketName/i.test(error);
        pushAgentToast(
          missingTable
            ? '云端草稿表缺失：在 Supabase Dashboard → SQL Editor 执行 vex/supabase/migrations/20260507140000_agent_task_drafts.sql 全文后重试（执行完等几秒再保存）'
            : missingBucket
              ? '存储桶缺失：执行参考资料桶（20260509120000）与封面桶（20260511100000）迁移 SQL 后再保存'
              : `草稿保存失败：${error}`,
        );
        return;
      }
      if (id) setActiveDraftId(id);
      setDraftNotice('草稿已保存');
      pushAgentToast('草稿已同步到云端 · 含已上传的招标计划书路径（左侧草稿箱可继续编辑）');
      window.dispatchEvent(new CustomEvent(AGENT_TASK_DRAFT_SAVED_EVENT));
      window.setTimeout(() => setDraftNotice(null), 4000);
    } catch (err) {
      setDraftNotice(null);
      const msg = err instanceof Error ? err.message : String(err);
      pushAgentToast(`草稿保存失败：${msg}`);
    }
  };

  const buildPublishPayload = async (): Promise<PublishTaskInput> => {
    const items = acceptanceItems.map((x) => x.trim()).filter(Boolean);
    const numbered = items.map((line, i) => `${i + 1}. ${line}`).join('\n');
    let desc = description.trim();
    if (llmModel && llmModel !== '不限') {
      desc += `${desc ? '\n\n' : ''}【指定大模型】${llmModel}`;
    }
    desc += `\n\n【阶段周期】招募 ${recruitDays} 天 · 开发 ${devDays} 天 · 验收 ${acceptDays} 天（共 ${totalDays} 天）`;
    desc += `\n【投标与门槛】上限：${maxBidders}；门槛：${developerThreshold}`;
    desc += `\n【分类】${categoryMeta.label}`;

    const uploaded = refAttachments.filter((a) => a.uploadStatus === 'uploaded' && a.storagePath);

    return {
      type: categoryMeta.taskType,
      title: title.trim(),
      description: desc,
      acceptanceCriteria: numbered || '（待补充验收标准）',
      deadline: deadlineISO,
      bountyAmount,
      tags: skillTags.length ? skillTags : [],
      referenceAttachments: uploaded.map((a) => ({path: a.storagePath!, fileName: a.fileName})),
      recruitDays,
      devDays,
      acceptDays,
    };
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (publishInFlightRef.current) return;
    if (!title.trim() || !description.trim()) return;
    const items = acceptanceItems.map((x) => x.trim()).filter(Boolean);
    if (!items.length) return;
    if (!bountyAmount || bountyAmount < 1) return;
    if (!agreed) return;
    if (refAttachments.some((a) => a.uploadStatus === 'uploading')) {
      pushAgentToast('请等待招标计划书上传完成后再发布');
      return;
    }
    if (refAttachments.some((a) => a.uploadStatus === 'error')) {
      pushAgentToast('请先移除上传失败的招标计划书或重新上传后再发布');
      return;
    }
    const uploadedForPublish = refAttachments.filter((a) => a.uploadStatus === 'uploaded' && a.storagePath);
    if (uploadedForPublish.length < 1) {
      pushAgentToast('请至少上传 1 份招标计划书后再发布');
      return;
    }

    setPublishSubmitting(true);
    publishInFlightRef.current = true;
    try {
      const {url: coverFinalUrl, error: coverUploadErr} = await flushCoverUpload();
      if (coverUploadErr) {
        pushAgentToast(
          coverUploadErr === 'not_signed_in' ? '请先登录后再上传任务封面' : coverUploadErr,
        );
        return;
      }
      const payload = await buildPublishPayload();
      const published = await publishTask({
        ...payload,
        coverImageUrl: coverFinalUrl ?? undefined,
      });
      if (!published) return;
      if (activeDraftId) {
        const {error} = await deleteAgentTaskDraftRow(activeDraftId);
        if (error && error !== 'not_signed_in') {
          pushAgentToast(`任务已发布；云端草稿删除未完成：${error}`);
        }
        setActiveDraftId(null);
      }
      window.dispatchEvent(new CustomEvent(AGENT_TASK_DRAFT_SAVED_EVENT));
      refAttachments.forEach((a) => {
        if (a.previewUrl?.startsWith('blob:')) revokeBlobUrl(a.previewUrl);
      });
      refBlobUrlsRef.current.clear();
      onClose();
    } finally {
      publishInFlightRef.current = false;
      setPublishSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-8 text-[#fff]" aria-busy={publishSubmitting}>
      <header className="flex flex-row items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="text-xl font-semibold tracking-tight md:text-2xl">发布 Agent 任务</h2>
          <p className="text-sm text-white/50">资金平台托管 · 全程可追溯</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-2">
          <button
            type="button"
            onClick={() => void applyLatestDraft()}
            className="whitespace-nowrap rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white/70 hover:bg-white/10"
          >
            载入最近草稿
          </button>
          {draftNotice ? <span className="text-xs text-[#72e3ad]">{draftNotice}</span> : null}
        </div>
      </header>

      {/* 基本信息 */}
      <section className="space-y-4">
        <h3 className="text-[15px] font-semibold text-white">基本信息</h3>
        <label className="block">
          <span className={labelCls}>
            任务标题<span className="text-red-500">*</span>
          </span>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例：构建一个能自动整理飞书会议纪要的 Agent"
            className={field}
          />
        </label>

        <div className="rounded-xl border border-[#272725] bg-[#1e1e1e]/80 px-4 py-4">
          <span className={labelCls}>
            招标计划书<span className="text-red-500">*</span>
          </span>
          <p className="mt-1 text-xs leading-relaxed text-white/45">
            至少上传 1 份后方可正式发布。用于向开发者说明需求与交付预期；支持 PRD / 设计稿 / PDF / 图片等。需登录；上传至
            Supabase 私有存储，草稿会保存路径，发布后任务大厅可签名下载（单文件 ≤50MB）。
          </p>
          <input
            ref={refMaterialsInputRef}
            type="file"
            className="sr-only"
            multiple
            tabIndex={-1}
            onChange={onRefMaterialsChange}
          />
          <button
            type="button"
            className="mt-3 flex w-full cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-[#1e1e1e] px-4 py-10 text-center transition-colors hover:border-[#72e3ad]/35 hover:bg-[#222]"
            onClick={() => refMaterialsInputRef.current?.click()}
          >
            <Upload className="mb-2 size-8 text-white/25" aria-hidden />
            <span className="text-sm text-white/55">点击上传 · PRD / 设计稿 / PDF / 图片</span>
            <span className="mt-1 text-xs text-white/35">
              正式发布前须至少保留 1 个已成功上传的文件；单文件 ≤50MB
            </span>
          </button>
          {refAttachments.length > 0 ? (
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {refAttachments.map((item) => (
                <li
                  key={item.id}
                  className="group relative overflow-hidden rounded-xl border border-[#272725] bg-[#1e1e1e]"
                >
                  <button
                    type="button"
                    className="absolute right-1.5 top-1.5 z-10 flex size-7 items-center justify-center rounded-lg bg-black/65 text-white/90 opacity-90 backdrop-blur-sm transition-opacity hover:bg-black/80"
                    aria-label={`移除 ${item.fileName}`}
                    onClick={() => removeRefAttachment(item.id)}
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                  <div className="aspect-[4/3] w-full bg-[#141414]">
                    {item.kind === 'image' && item.previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.previewUrl}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : item.kind === 'pdf' && item.previewUrl ? (
                      <div className="flex size-full flex-col items-center justify-center gap-2 px-3 text-center">
                        <FileText className="size-10 shrink-0 text-red-400/75" aria-hidden />
                        <span className="text-[10px] font-medium uppercase tracking-wide text-white/35">PDF</span>
                        <a
                          href={item.previewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg bg-[#72e3ad]/15 px-2.5 py-1 text-[11px] font-medium text-[#72e3ad] ring-1 ring-[#72e3ad]/25 transition-colors hover:bg-[#72e3ad]/25"
                          onClick={(e) => e.stopPropagation()}
                        >
                          新标签页预览
                        </a>
                      </div>
                    ) : (
                      <div className="flex size-full flex-col items-center justify-center gap-1 px-2 text-center">
                        <FileText className="size-8 text-white/30" aria-hidden />
                      </div>
                    )}
                  </div>
                  <div className="border-t border-[#272725] px-2 py-1.5">
                    <p className="truncate text-[11px] font-medium text-white/85" title={item.fileName}>
                      {item.fileName}
                    </p>
                    <p className="text-[10px] text-white/40">{formatFileSize(item.size)}</p>
                    {item.uploadStatus === 'uploading' ? (
                      <p className="mt-0.5 text-[10px] text-amber-400/95">上传中…</p>
                    ) : item.uploadStatus === 'error' ? (
                      <p className="mt-0.5 truncate text-[10px] text-red-400/95" title={item.uploadError}>
                        {item.uploadError ?? '上传失败'}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-[10px] text-[#72e3ad]/75">已同步云端</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
          {refAttachments.length >= MAX_REF_ATTACHMENTS ? (
            <p className="mt-2 text-xs text-amber-500/90">
              已达上限 {MAX_REF_ATTACHMENTS} 个文件，可先移除再继续添加。
            </p>
          ) : null}
        </div>

        <div className="rounded-xl border border-[#272725] bg-[#1e1e1e]/80 px-4 py-4">
          <span className={labelCls}>任务卡片封面图（可选）</span>
          <p className="mt-1 text-xs leading-relaxed text-white/45">
            展示在任务大厅卡片顶部；建议横图。支持 JPEG / PNG / WebP / GIF，单张不超过 5MB。
          </p>
          <input
            ref={coverFileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={onCoverImageChange}
          />
          <div className="mt-3 flex flex-wrap items-start gap-4">
            {coverBlobPreview || coverPublicUrl ? (
              <div className="relative overflow-hidden rounded-lg border border-[#272725] ring-1 ring-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element -- 预览 blob 或外链 */}
                <img
                  src={coverBlobPreview ?? coverPublicUrl!}
                  alt="任务封面预览"
                  className="h-36 w-[min(100%,28rem)] object-cover"
                />
              </div>
            ) : null}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => coverFileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#242424] px-4 py-2 text-xs font-medium text-white/85 hover:bg-white/10"
              >
                <Upload size={16} aria-hidden />
                {coverBlobPreview || coverPublicUrl ? '更换封面' : '上传封面'}
              </button>
              {coverBlobPreview || coverPublicUrl ? (
                <button
                  type="button"
                  onClick={clearCoverImage}
                  className="text-left text-xs text-white/50 hover:text-white/75"
                >
                  移除封面
                </button>
              ) : null}
            </div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="block">
            <span className={labelCls}>
              分类<span className="text-red-500">*</span>
            </span>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className={field}
            >
              {AGENT_TASK_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id} className="bg-[#242424]">
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={labelCls}>指定大模型</span>
            <select value={llmModel} onChange={(e) => setLlmModel(e.target.value)} className={field}>
              {LLM_MODEL_OPTIONS.map((m) => (
                <option key={m} value={m} className="bg-[#242424]">
                  {m}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block">
          <span className={labelCls}>
            任务描述<span className="text-red-500">*</span>
          </span>
          <textarea
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="说清楚你要做什么 Agent · 使用场景 · 期望效果"
            className={`${field} min-h-[100px] resize-y`}
          />
        </label>
      </section>

      {/* 验收标准 */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline gap-2">
          <h3 className="text-[15px] font-semibold text-white">
            验收标准<span className="text-red-500">*</span>
          </h3>
          <span className="text-xs text-white/45">可量化才能避免纠纷</span>
        </div>
        <div className="space-y-2">
          {acceptanceItems.map((line, i) => (
            <div key={i} className="flex gap-2">
              <input
                value={line}
                onChange={(e) => updateAcceptance(i, e.target.value)}
                placeholder={
                  i === 0 ? '输入飞书会议链接，5 分钟内输出结构化纪要' : `验收项 ${i + 1}`
                }
                className={field}
              />
              {acceptanceItems.length > 1 ? (
                <button
                  type="button"
                  onClick={() => removeAcceptance(i)}
                  className="shrink-0 rounded-[10px] border border-[#272725] px-3 text-xs text-white/50 hover:bg-white/10"
                >
                  删除
                </button>
              ) : null}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={addAcceptanceRow}
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-dashed border-white/25 px-3 py-2 text-xs font-medium text-white/70 hover:border-[#72e3ad]/40 hover:text-[#72e3ad]"
        >
          <Plus className="size-3.5" aria-hidden />
          增加验收项
        </button>
      </section>

      {/* 任务金额 */}
      <section className="space-y-2">
        <label className="block">
          <span className={labelCls}>
            任务金额<span className="text-red-500">*</span>
          </span>
          <div className="relative mt-1.5">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-white/50">
              ¥
            </span>
            <input
              type="number"
              min={1}
              required
              value={bountyAmount || ''}
              onChange={(e) => setBountyAmount(Number(e.target.value))}
              className={`${field} pl-8 pr-12 tabular-nums`}
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-white/45">
              元
            </span>
          </div>
        </label>
        <p className="text-xs text-white/45">同类任务成交价 ¥ 3,200 - ¥ 12,000</p>
      </section>

      {/* 各阶段时间 */}
      <section className="rounded-xl border border-[#272725] bg-[#222222] p-4 md:p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold text-white">
              各阶段时间分配<span className="text-red-500">*</span>
            </h3>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-white/45">
              设置每个阶段需要的天数，状态机会自动按节奏推进
            </p>
          </div>
          <div className="text-right text-xs text-white/55 md:text-sm">
            <div className="font-medium text-white/80">
              总周期 {totalDays} 天 · 截至 {formatCnDeadline(totalDays)}
            </div>
          </div>
        </div>

        <div className="mb-6 flex h-9 min-w-0 overflow-hidden rounded-lg">
          <div
            className="flex min-w-0 items-center justify-center bg-emerald-600/90 px-1 text-[10px] font-medium text-white sm:text-[11px]"
            style={{flex: `${recruitDays} 1 0%`} satisfies CSSProperties}
          >
            <span className="truncate">{`招募 · ${recruitDays} 天`}</span>
          </div>
          <div
            className="flex min-w-0 items-center justify-center bg-amber-600/85 px-1 text-[10px] font-medium text-white sm:text-[11px]"
            style={{flex: `${devDays} 1 0%`} satisfies CSSProperties}
          >
            <span className="truncate">{`开发 · ${devDays} 天`}</span>
          </div>
          <div
            className="flex min-w-0 items-center justify-center bg-rose-500/80 px-1 text-[10px] font-medium text-white sm:text-[11px]"
            style={{flex: `${acceptDays} 1 0%`} satisfies CSSProperties}
          >
            <span className="truncate">{`验收 · ${acceptDays} 天`}</span>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <PhaseCard
            title="招募期"
            subtitle="开发者投标"
            value={recruitDays}
            onChange={setRecruitDays}
          />
          <PhaseCard
            title="开发期"
            subtitle="中标后开发"
            value={devDays}
            onChange={setDevDays}
          />
          <PhaseCard
            title="验收期"
            subtitle="测试与确认"
            value={acceptDays}
            onChange={setAcceptDays}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#2f2f2f] pt-4">
          <span className="text-xs text-white/45">推荐节奏</span>
          {(Object.keys(TIMELINE_PRESETS) as Array<keyof typeof TIMELINE_PRESETS>).map((key) => {
            const p = TIMELINE_PRESETS[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setRecruitDays(p.recruit);
                  setDevDays(p.dev);
                  setAcceptDays(p.accept);
                }}
                className="rounded-lg border border-[#353535] bg-[#2a2a2a] px-3 py-1.5 text-xs text-white/80 hover:border-[#72e3ad]/35 hover:text-[#72e3ad]"
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* 高级选项 */}
      <section className="rounded-xl border border-[#272725] bg-transparent p-4 md:p-5">
        <div className="mb-4 flex flex-wrap items-baseline gap-2">
          <h3 className="text-[15px] font-semibold text-white">高级选项</h3>
          <span className="text-xs text-white/45">不填用默认值即可</span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block">
            <span className={labelCls}>投标人数上限</span>
            <select value={maxBidders} onChange={(e) => setMaxBidders(e.target.value)} className={field}>
              {MAX_BIDDER_OPTIONS.map((o) => (
                <option key={o} value={o} className="bg-[#242424]">
                  {o}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={labelCls}>开发者门槛</span>
            <select
              value={developerThreshold}
              onChange={(e) => setDeveloperThreshold(e.target.value)}
              className={field}
            >
              {DEVELOPER_THRESHOLD_OPTIONS.map((o) => (
                <option key={o} value={o} className="bg-[#242424]">
                  {o}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4">
          <span className={labelCls}>技能标签</span>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 rounded-[10px] border border-[#272725] bg-[#242424] px-2 py-2">
            {skillTags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] ring-1 ring-white/18"
                style={{background: skillTagGradient(tag)}}
              >
                {tag}
                <button
                  type="button"
                  className="text-white/70 hover:text-white"
                  onClick={() => setSkillTags((s) => s.filter((t) => t !== tag))}
                  aria-label={`移除 ${tag}`}
                >
                  ×
                </button>
              </span>
            ))}
            <input
              type="text"
              enterKeyHint="done"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={onTagKeyDown}
              onBlur={onTagBlur}
              placeholder=""
              className="min-w-[120px] flex-1 bg-transparent px-1 py-1 text-sm text-white outline-none placeholder:text-white/35"
              autoComplete="off"
            />
            <button
              type="button"
              className="shrink-0 rounded-md border border-white/15 px-2 py-1 text-[11px] text-white/70 hover:bg-white/10"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => addTag()}
            >
              添加
            </button>
          </div>
        </div>
      </section>

      {/* 底部汇总 */}
      <div className="space-y-4 rounded-xl border border-[#2f2f2f] bg-[#262626] p-4 md:p-5">
        <div className="flex justify-between text-sm">
          <span className="text-white/55">提交时冻结</span>
          <span className="tabular-nums text-white">¥ {bountyAmount.toLocaleString('zh-CN')}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-white/55">平台服务费由开发者侧承担 8%</span>
          <span className="tabular-nums text-white/45 line-through">- {platformFee.toLocaleString('zh-CN')}</span>
        </div>
        <div className="flex justify-between border-t border-[#353535] pt-3 text-base font-semibold">
          <span className="text-white">开发者验收通过后实收</span>
          <span className="tabular-nums text-[#72e3ad]">
            ¥ {developerReceives.toLocaleString('zh-CN')}
          </span>
        </div>
      </div>

      <div className="flex items-start gap-2 text-xs leading-relaxed text-white/65">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5 size-4 shrink-0 rounded border-[#272725] bg-[#242424] accent-[#72e3ad]"
          aria-describedby="agent-publish-agreement-hint"
        />
        <p id="agent-publish-agreement-hint">
          我已阅读并同意
          <button type="button" className="mx-0.5 text-[#72e3ad] underline-offset-2 hover:underline">
            《任务发布协议》
          </button>
          和
          <button type="button" className="mx-0.5 text-[#72e3ad] underline-offset-2 hover:underline">
            《资金托管规则》
          </button>
        </p>
      </div>

      <div className="flex flex-wrap justify-end gap-3 pb-2">
        <button
          type="button"
          disabled={publishSubmitting}
          onClick={persistDraft}
          className="rounded-[10px] border border-white/20 bg-transparent px-5 py-2.5 text-sm font-medium text-white hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
        >
          保存草稿
        </button>
        <button
          type="submit"
          disabled={!agreed || publishSubmitting}
          className="inline-flex min-w-[12rem] items-center justify-center gap-2 rounded-[10px] bg-[#72e3ad] px-5 py-2.5 text-sm font-semibold text-[#1e2723] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {publishSubmitting ? (
            <>
              <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
              正在发布…
            </>
          ) : (
            <>提交并冻结 ¥ {bountyAmount.toLocaleString('zh-CN')}</>
          )}
        </button>
      </div>
    </form>
  );
}

function PhaseCard({
  title,
  subtitle,
  value,
  onChange,
}: {
  title: string;
  subtitle: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="rounded-[10px] border border-[#303030] bg-[#282828] p-3">
      <div className="text-[13px] font-semibold text-white">{title}</div>
      <div className="mt-0.5 text-[11px] text-white/45">{subtitle}</div>
      <div className="mt-3 flex items-center gap-1">
        <input
          type="number"
          min={1}
          value={value}
          onChange={(e) => onChange(Math.max(1, Number(e.target.value) || 1))}
          className="w-full min-w-0 rounded-lg border border-[#353535] bg-[#1c1c1c] px-2 py-1.5 text-sm tabular-nums text-white outline-none focus-visible:ring-1 focus-visible:ring-[#72e3ad]/40"
        />
        <span className="shrink-0 text-xs text-white/45">天</span>
      </div>
    </div>
  );
}
