'use client';

import {useRouter} from 'next/navigation';
import {useCallback, useEffect, useMemo, useRef, useState, type FormEvent} from 'react';
import {NeonCheckbox} from '@/components/ui/animated-check-box';
import {FileUploadCard, type UploadedFile} from '@/components/ui/file-upload-card';
import {sameLogicalTag, TagInput, type Tag} from '@/components/ui/tag-input';
import type {AgentIntegrationMode, AgentPricingMode} from '@/types/marketplace-prd';
import type {ShelfAgent} from '@/types/marketplace-display';
import {cn} from '@/lib/utils';

const SCENE_OPTIONS = ['内容创作', '数据分析', '编程辅助', '客服', '教育', '其他'] as const;

/** 能力标签备选池（与货架常用标签对齐；已选可不在池中） */
const TAG_OPTIONS: Tag[] = [
  {id: 'rag', label: 'RAG'},
  {id: 'langchain', label: 'LangChain'},
  {id: 'python', label: 'Python'},
  {id: 'b2b', label: 'B2B'},
  {id: 'sql', label: 'SQL'},
  {id: 'nl2sql', label: 'NL2SQL'},
  {id: '客服', label: '客服'},
  {id: '知识库', label: '知识库'},
  {id: 'llm', label: 'LLM'},
  {id: '写作', label: '写作'},
  {id: '内容', label: '内容'},
  {id: '编程', label: '编程'},
  {id: 'devops', label: 'DevOps'},
  {id: '静态分析', label: '静态分析'},
  {id: 'webhook', label: 'Webhook'},
  {id: 'embed', label: '嵌入式'},
  {id: 'api', label: 'API'},
  {id: '数据分析', label: '数据分析'},
  {id: '语音', label: '语音'},
  {id: '协同', label: '协同'},
  {id: '教育', label: '教育'},
  {id: '打卡', label: '打卡'},
  {id: 'oauth', label: 'OAuth'},
  {id: 'markdown', label: 'Markdown'},
  {id: 'langgraph', label: 'LangGraph'},
];

const emptyForm = {
  name: '',
  summary: '',
  description: '',
  tags: '',
  scenes: [] as string[],
  cover_image_url: '',
  demo_video_url: '',
  integration_mode: 'api' as AgentIntegrationMode,
  api_endpoint: '',
  pricing_mode: 'monthly' as AgentPricingMode,
  price: '',
  trial_enabled: true,
  trial_times: '3',
  trial_days: '',
};

/** 支持失焦单字段校验的表单项（试用配置等不在提交审核必填链路内） */
type AgentBlurField =
  | 'name'
  | 'summary'
  | 'description'
  | 'tags'
  | 'scenes'
  | 'cover_image_url'
  | 'integration_mode'
  | 'api_endpoint'
  | 'pricing_mode'
  | 'price';

function parseTagList(tags: string): string[] {
  return tags
    .split(/[,，]/)
    .map((x) => x.trim())
    .filter(Boolean);
}

/** 单字段校验（与提交审核规则一致） */
function getFieldBlurError(field: AgentBlurField, f: typeof emptyForm): string | null {
  switch (field) {
    case 'name': {
      const nameLen = f.name.trim().length;
      if (nameLen < 2 || nameLen > 30) return 'Agent 名称需 2～30 字';
      return null;
    }
    case 'summary':
      if (f.summary.trim().length === 0 || f.summary.length > 60)
        return '一句话介绍必填且不超过 60 字';
      return null;
    case 'description':
      if (f.description.trim().length === 0 || f.description.length > 5000)
        return '详细描述必填且不超过 5000 字';
      return null;
    case 'tags': {
      const tagList = parseTagList(f.tags);
      if (tagList.length === 0 || tagList.length > 5) return '能力标签请选择 1～5 个';
      return null;
    }
    case 'scenes':
      if (f.scenes.length === 0) return '请至少选择一个适用场景';
      return null;
    case 'cover_image_url':
      if (!f.cover_image_url.trim()) return '请上传封面图或填写封面图 URL';
      return null;
    case 'integration_mode':
      if (f.integration_mode === 'api' && !f.api_endpoint.trim()) return 'API 接入须填写端点地址';
      return null;
    case 'api_endpoint':
      if (f.integration_mode === 'api' && !f.api_endpoint.trim()) return 'API 接入须填写端点地址';
      return null;
    case 'pricing_mode':
      if (f.pricing_mode !== 'free') {
        const p = Number(f.price);
        if (!Number.isFinite(p) || p <= 0) return '当前定价模式下价格无效';
      }
      return null;
    case 'price':
      if (f.pricing_mode !== 'free') {
        const p = Number(f.price);
        if (!Number.isFinite(p) || p <= 0) return '当前定价模式下价格无效';
      }
      return null;
    default:
      return null;
  }
}

const SUBMIT_REVIEW_FIELDS: AgentBlurField[] = [
  'name',
  'summary',
  'description',
  'tags',
  'scenes',
  'cover_image_url',
  'api_endpoint',
  'price',
];

type Props = {
  mode: 'create' | 'edit';
  initial?: ShelfAgent;
};

/** 与提交审核校验一致；返回首条错误文案，通过则为 null */
function getSubmitReviewError(f: typeof emptyForm): string | null {
  for (const field of SUBMIT_REVIEW_FIELDS) {
    const err = getFieldBlurError(field, f);
    if (err) return err;
  }
  return null;
}

function FieldError({show, children}: {show: boolean; children: React.ReactNode}) {
  if (!show || !children) return null;
  return <p className="text-xs text-destructive">{children}</p>;
}

function ReqStar() {
  return (
    <span className="text-destructive" aria-hidden>
      *
    </span>
  );
}

export default function AgentUpsertForm({mode, initial}: Props) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState(() => {
    if (!initial) return {...emptyForm};
    return {
      name: initial.name,
      summary: initial.summary,
      description: initial.description,
      tags: initial.tags.join(', '),
      scenes: [...initial.scenes],
      cover_image_url: initial.cover_image_url,
      demo_video_url: initial.demo_video_url ?? '',
      integration_mode: initial.integration_mode,
      api_endpoint: initial.api_endpoint,
      pricing_mode: initial.pricing_mode,
      price: initial.price != null ? String(initial.price) : '',
      trial_enabled: initial.trial_enabled,
      trial_times: initial.trial_times != null ? String(initial.trial_times) : '3',
      trial_days: initial.trial_days != null ? String(initial.trial_days) : '',
    };
  });

  const locked = mode === 'edit' && initial?.status === 'approved';

  const initialCoverUrlRef = useRef(initial?.cover_image_url ?? '');
  const initialDemoUrlRef = useRef(initial?.demo_video_url ?? '');
  const coverUploadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const demoUploadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [coverFiles, setCoverFiles] = useState<UploadedFile[]>([]);
  const [demoFiles, setDemoFiles] = useState<UploadedFile[]>([]);

  useEffect(() => {
    return () => {
      if (coverUploadTimerRef.current) clearInterval(coverUploadTimerRef.current);
      if (demoUploadTimerRef.current) clearInterval(demoUploadTimerRef.current);
    };
  }, []);

  const handleCoverFilesChange = (files: File[]) => {
    if (locked) return;
    const file = files[0];
    if (!file) return;
    if (coverUploadTimerRef.current) {
      clearInterval(coverUploadTimerRef.current);
      coverUploadTimerRef.current = null;
    }
    const id = `${file.name}-${Date.now()}`;
    setCoverFiles([{id, file, progress: 0, status: 'uploading'}]);
    let progress = 0;
    coverUploadTimerRef.current = setInterval(() => {
      progress = Math.min(progress + 22, 100);
      const status: UploadedFile['status'] = progress >= 100 ? 'completed' : 'uploading';
      setCoverFiles([{id, file, progress, status}]);
      if (progress >= 100 && coverUploadTimerRef.current) {
        clearInterval(coverUploadTimerRef.current);
        coverUploadTimerRef.current = null;
        setForm((prev) => {
          if (prev.cover_image_url.startsWith('blob:')) URL.revokeObjectURL(prev.cover_image_url);
          return {...prev, cover_image_url: URL.createObjectURL(file)};
        });
      }
    }, 110);
  };

  const handleCoverRemove = () => {
    if (coverUploadTimerRef.current) {
      clearInterval(coverUploadTimerRef.current);
      coverUploadTimerRef.current = null;
    }
    setCoverFiles([]);
    setForm((prev) => {
      if (prev.cover_image_url.startsWith('blob:')) URL.revokeObjectURL(prev.cover_image_url);
      return {...prev, cover_image_url: initialCoverUrlRef.current};
    });
  };

  const handleDemoFilesChange = (files: File[]) => {
    if (locked) return;
    const file = files[0];
    if (!file) return;
    if (demoUploadTimerRef.current) {
      clearInterval(demoUploadTimerRef.current);
      demoUploadTimerRef.current = null;
    }
    const id = `${file.name}-${Date.now()}`;
    setDemoFiles([{id, file, progress: 0, status: 'uploading'}]);
    let progress = 0;
    demoUploadTimerRef.current = setInterval(() => {
      progress = Math.min(progress + 22, 100);
      const status: UploadedFile['status'] = progress >= 100 ? 'completed' : 'uploading';
      setDemoFiles([{id, file, progress, status}]);
      if (progress >= 100 && demoUploadTimerRef.current) {
        clearInterval(demoUploadTimerRef.current);
        demoUploadTimerRef.current = null;
        setForm((prev) => {
          if (prev.demo_video_url.startsWith('blob:')) URL.revokeObjectURL(prev.demo_video_url);
          return {...prev, demo_video_url: URL.createObjectURL(file)};
        });
      }
    }, 110);
  };

  const handleDemoRemove = () => {
    if (demoUploadTimerRef.current) {
      clearInterval(demoUploadTimerRef.current);
      demoUploadTimerRef.current = null;
    }
    setDemoFiles([]);
    setForm((prev) => {
      if (prev.demo_video_url.startsWith('blob:')) URL.revokeObjectURL(prev.demo_video_url);
      return {...prev, demo_video_url: initialDemoUrlRef.current};
    });
  };

  const toggleScene = (s: string) => {
    setForm((f) => ({
      ...f,
      scenes: f.scenes.includes(s) ? f.scenes.filter((x) => x !== s) : [...f.scenes, s],
    }));
  };

  const formRef = useRef(form);
  formRef.current = form;

  const tagsSectionRef = useRef<HTMLDivElement>(null);
  const scenesSectionRef = useRef<HTMLFieldSetElement>(null);
  const coverSectionRef = useRef<HTMLDivElement>(null);

  const [touched, setTouched] = useState<Partial<Record<AgentBlurField, boolean>>>({});
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<AgentBlurField, string>>>({});

  const runBlurValidate = useCallback(
    (field: AgentBlurField) => {
      if (locked) return;
      setTouched((t) => ({...t, [field]: true}));
      const err = getFieldBlurError(field, formRef.current);
      setFieldErrors((prev) => {
        const next = {...prev};
        if (err) next[field] = err;
        else delete next[field];
        return next;
      });
    },
    [locked],
  );

  useEffect(() => {
    const touchedFields = (Object.keys(touched) as AgentBlurField[]).filter((k) => touched[k]);
    if (touchedFields.length === 0) return;
    setFieldErrors((prev) => {
      const next = {...prev};
      let changed = false;
      for (const field of touchedFields) {
        const err = getFieldBlurError(field, form);
        if (err) {
          if (next[field] !== err) {
            next[field] = err;
            changed = true;
          }
        } else if (next[field]) {
          delete next[field];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [form, touched]);

  useEffect(() => {
    if (locked) return;
    const els: Array<[HTMLElement | null, AgentBlurField]> = [
      [tagsSectionRef.current, 'tags'],
      [scenesSectionRef.current, 'scenes'],
      [coverSectionRef.current, 'cover_image_url'],
    ];
    const cleanups: (() => void)[] = [];
    for (const [el, field] of els) {
      if (!el) continue;
      const onFocusOut = (ev: FocusEvent) => {
        const next = ev.relatedTarget as Node | null;
        if (next !== null && el.contains(next)) return;
        runBlurValidate(field);
      };
      el.addEventListener('focusout', onFocusOut);
      cleanups.push(() => el.removeEventListener('focusout', onFocusOut));
    }
    return () => cleanups.forEach((c) => c());
  }, [locked, runBlurValidate]);

  const coverUploading = coverFiles.some((x) => x.status === 'uploading');
  const demoUploading = demoFiles.some((x) => x.status === 'uploading');

  const submitReviewError = useMemo(() => getSubmitReviewError(form), [form]);
  const submitReviewBlockedReason =
    coverUploading ? '封面图正在上传，请稍候' : demoUploading ? '预览视频正在上传，请稍候' : submitReviewError;

  const onSubmit = (e: FormEvent, draft: boolean) => {
    e.preventDefault();
    setMsg(null);
    const err = getSubmitReviewError(form);
    if (coverUploading) {
      setMsg('封面图正在上传，请稍候');
      return;
    }
    if (demoUploading) {
      setMsg('预览视频正在上传，请稍候');
      return;
    }
    if (err) {
      setMsg(err);
      return;
    }
    setMsg(
      draft
        ? '已存为草稿（当前未写入服务端）。'
        : '校验通过：将进入审核队列。',
    );
    if (!draft) router.push('/dev-center/agents');
  };

  const integrationHelp = useMemo(() => {
    switch (form.integration_mode) {
      case 'api':
        return '平台将对填写的地址发起连通性 GET 检测。';
      case 'embed':
        return '嵌入代码将由控制台生成脚本片段。';
      default:
        return 'Webhook 需在控制台配置回调密钥。';
    }
  }, [form.integration_mode]);

  const selectedTags = useMemo((): Tag[] => {
    const parts = form.tags
      .split(/[,，]/)
      .map((x) => x.trim())
      .filter(Boolean);
    const merged: Tag[] = [];
    for (const part of parts) {
      const hit =
        TAG_OPTIONS.find((o) => o.label === part) ??
        TAG_OPTIONS.find((o) => o.label.toLowerCase() === part.toLowerCase()) ??
        TAG_OPTIONS.find((o) => o.id.toLowerCase() === part.toLowerCase());
      const t = hit ?? {id: part, label: part};
      if (!merged.some((d) => sameLogicalTag(d, t))) merged.push(t);
      if (merged.length >= 5) break;
    }
    return merged;
  }, [form.tags]);

  const tagsIssue = Boolean(touched.tags && fieldErrors.tags);
  const scenesIssue = Boolean(touched.scenes && fieldErrors.scenes);
  const coverIssue = Boolean(touched.cover_image_url && fieldErrors.cover_image_url);
  const apiEndpointErrMsg =
    form.integration_mode === 'api' &&
    (touched.integration_mode || touched.api_endpoint) &&
    (fieldErrors.integration_mode ?? fieldErrors.api_endpoint)
      ? (fieldErrors.integration_mode ?? fieldErrors.api_endpoint)
      : '';
  const pricingErrMsg =
    form.pricing_mode !== 'free' && (touched.pricing_mode || touched.price)
      ? (fieldErrors.pricing_mode ?? fieldErrors.price)
      : '';

  return (
    <div className="mx-auto max-w-3xl space-y-8 pb-12">
      <div>
        <h1 className="text-3xl font-light">{mode === 'create' ? '创建 Agent' : '编辑 Agent'}</h1>
      </div>

      {locked ? (
        <p className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">
          该 Agent 已上架推广；修改需在正式环境中走变更审核流程（此处为只读）。
        </p>
      ) : null}

      <form className="space-y-6" onSubmit={(e) => onSubmit(e, false)}>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-muted-foreground">
            <ReqStar /> Agent 名称（2～30 字）
          </span>
          <input
            required
            disabled={locked}
            value={form.name}
            aria-invalid={Boolean(touched.name && fieldErrors.name)}
            onChange={(e) => setForm((f) => ({...f, name: e.target.value}))}
            onBlur={() => runBlurValidate('name')}
            className={cn(
              'w-full rounded-lg bg-muted px-3 py-2 text-sm outline-none ring-1 ring-border/80 disabled:opacity-60',
              touched.name && fieldErrors.name && 'ring-destructive',
            )}
          />
          <FieldError show={Boolean(touched.name && fieldErrors.name)}>{fieldErrors.name}</FieldError>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-muted-foreground">
            <ReqStar /> 一句话介绍（≤60 字）
          </span>
          <input
            required
            disabled={locked}
            value={form.summary}
            maxLength={60}
            aria-invalid={Boolean(touched.summary && fieldErrors.summary)}
            onChange={(e) => setForm((f) => ({...f, summary: e.target.value}))}
            onBlur={() => runBlurValidate('summary')}
            className={cn(
              'w-full rounded-lg bg-muted px-3 py-2 text-sm outline-none ring-1 ring-border/80 disabled:opacity-60',
              touched.summary && fieldErrors.summary && 'ring-destructive',
            )}
          />
          <FieldError show={Boolean(touched.summary && fieldErrors.summary)}>
            {fieldErrors.summary}
          </FieldError>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-muted-foreground">
            <ReqStar /> 详细描述（Markdown 文本，≤5000 字）
          </span>
          <textarea
            required
            disabled={locked}
            rows={10}
            maxLength={5000}
            value={form.description}
            aria-invalid={Boolean(touched.description && fieldErrors.description)}
            onChange={(e) => setForm((f) => ({...f, description: e.target.value}))}
            onBlur={() => runBlurValidate('description')}
            className={cn(
              'w-full rounded-lg bg-muted px-3 py-2 text-sm outline-none ring-1 ring-border/80 disabled:opacity-60',
              touched.description && fieldErrors.description && 'ring-destructive',
            )}
          />
          <FieldError show={Boolean(touched.description && fieldErrors.description)}>
            {fieldErrors.description}
          </FieldError>
        </label>

        <div ref={tagsSectionRef} className="space-y-1">
          <span className="text-xs font-medium text-muted-foreground">
            <ReqStar /> 能力标签（最多 5 个，从备选添加）
          </span>
          <TagInput
            hideHeading
            maxTags={5}
            disabled={locked}
            options={TAG_OPTIONS}
            value={selectedTags}
            className={cn(tagsIssue && '[&_.rounded-lg]:ring-destructive')}
            onChange={(tags) =>
              setForm((f) => ({
                ...f,
                tags: tags.map((t) => t.label).join(', '),
              }))
            }
          />
          <FieldError show={tagsIssue}>{fieldErrors.tags}</FieldError>
        </div>

        <fieldset
          ref={scenesSectionRef}
          className={cn('space-y-2 rounded-lg', scenesIssue && 'ring-1 ring-destructive')}
        >
          <legend className="text-xs font-medium text-muted-foreground">
            <ReqStar /> 适用场景（多选）
          </legend>
          <div className="flex flex-wrap gap-x-5 gap-y-3">
            {SCENE_OPTIONS.map((s) => (
              <NeonCheckbox
                key={s}
                checked={form.scenes.includes(s)}
                disabled={locked}
                label={s}
                onChange={() => toggleScene(s)}
              />
            ))}
          </div>
          <FieldError show={scenesIssue}>{fieldErrors.scenes}</FieldError>
        </fieldset>

        <div className="rounded-xl bg-muted/40 p-4 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">输入 / 输出样例</p>
          <p className="mt-1">
            PRD 要求各至少 1 条并可附文件；封面与预览视频支持下方拖拽上传（本地模拟进度，生成浏览器本地预览链接）。
          </p>
        </div>

        <div
          ref={coverSectionRef}
          className={cn('space-y-2 rounded-lg', coverIssue && 'ring-1 ring-destructive ring-offset-2 ring-offset-background')}
        >
          <span className="text-xs font-medium text-muted-foreground">
            <ReqStar /> 封面图（建议 16:9）
          </span>
          {form.cover_image_url ? (
            <div className="overflow-hidden rounded-lg ring-1 ring-border/80">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={form.cover_image_url} alt="" className="max-h-36 w-full object-cover" />
            </div>
          ) : null}
          <FileUploadCard
            compact
            disabled={locked}
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple={false}
            maxFiles={1}
            title="上传封面图"
            subtitle="用于货架卡片展示；当前不会上传到服务器，完成后使用本地预览地址。"
            formatsHint="JPEG / PNG / WebP / GIF，建议 16:9，≤ 50MB。"
            browseLabel="选择图片"
            files={coverFiles}
            onFilesChange={handleCoverFilesChange}
            onFileRemove={() => handleCoverRemove()}
            className="max-w-none shadow-none"
          />
          <FieldError show={coverIssue}>{fieldErrors.cover_image_url}</FieldError>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-medium text-muted-foreground">预览视频（可选，≤60s）</span>
          {form.demo_video_url ? (
            <video
              src={form.demo_video_url}
              controls
              className="max-h-44 w-full rounded-lg bg-black ring-1 ring-border/80"
            />
          ) : null}
          <FileUploadCard
            compact
            disabled={locked}
            accept="video/mp4,video/webm,video/quicktime"
            multiple={false}
            maxFiles={1}
            title="上传预览视频"
            subtitle="可选；本地预览，不会上传到服务器。"
            formatsHint="MP4 / WebM，建议 ≤ 60s，≤ 50MB。"
            browseLabel="选择视频"
            files={demoFiles}
            onFilesChange={handleDemoFilesChange}
            onFileRemove={() => handleDemoRemove()}
            className="max-w-none shadow-none"
          />
        </div>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-muted-foreground">接入方式</span>
          <select
            disabled={locked}
            value={form.integration_mode}
            aria-invalid={Boolean(apiEndpointErrMsg)}
            onChange={(e) =>
              setForm((f) => ({...f, integration_mode: e.target.value as AgentIntegrationMode}))
            }
            onBlur={() => runBlurValidate('integration_mode')}
            className={cn(
              'w-full rounded-lg bg-muted px-3 py-2 text-sm outline-none ring-1 ring-border/80 disabled:opacity-60',
              Boolean(apiEndpointErrMsg) && 'ring-destructive',
            )}
          >
            <option value="api">API 接入</option>
            <option value="embed">嵌入代码</option>
            <option value="webhook">Webhook</option>
          </select>
          <span className="block pt-1 text-[11px] text-muted-foreground">{integrationHelp}</span>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-muted-foreground">
            {form.integration_mode === 'api' ? (
              <>
                <ReqStar />{' '}
              </>
            ) : null}
            API 端点地址
          </span>
          <input
            disabled={locked || form.integration_mode !== 'api'}
            value={form.api_endpoint}
            aria-invalid={Boolean(form.integration_mode === 'api' && touched.api_endpoint && fieldErrors.api_endpoint)}
            onChange={(e) => setForm((f) => ({...f, api_endpoint: e.target.value}))}
            onBlur={() => runBlurValidate('api_endpoint')}
            className={cn(
              'w-full rounded-lg bg-muted px-3 py-2 text-sm outline-none ring-1 ring-border/80 disabled:opacity-60',
              form.integration_mode === 'api' && touched.api_endpoint && fieldErrors.api_endpoint && 'ring-destructive',
            )}
          />
          <FieldError show={Boolean(apiEndpointErrMsg)}>{apiEndpointErrMsg}</FieldError>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-muted-foreground">定价模式</span>
          <select
            disabled={locked}
            value={form.pricing_mode}
            aria-invalid={Boolean(pricingErrMsg)}
            onChange={(e) => setForm((f) => ({...f, pricing_mode: e.target.value as AgentPricingMode}))}
            onBlur={() => runBlurValidate('pricing_mode')}
            className={cn(
              'w-full rounded-lg bg-muted px-3 py-2 text-sm outline-none ring-1 ring-border/80 disabled:opacity-60',
              Boolean(pricingErrMsg) && 'ring-destructive',
            )}
          >
            <option value="free">完全免费</option>
            <option value="monthly">按月订阅</option>
            <option value="yearly">按年订阅</option>
            <option value="buyout">买断</option>
            <option value="usage">按调用量</option>
          </select>
        </label>

        {form.pricing_mode !== 'free' ? (
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">
              <ReqStar /> 价格（人民币）
            </span>
            <input
              disabled={locked}
              type="number"
              step="0.01"
              min={0}
              value={form.price}
              aria-invalid={Boolean(touched.price && fieldErrors.price)}
              onChange={(e) => setForm((f) => ({...f, price: e.target.value}))}
              onBlur={() => runBlurValidate('price')}
              className={cn(
                'w-full rounded-lg bg-muted px-3 py-2 text-sm outline-none ring-1 ring-border/80 disabled:opacity-60',
                touched.price && fieldErrors.price && 'ring-destructive',
              )}
            />
            <FieldError show={Boolean(pricingErrMsg)}>{pricingErrMsg}</FieldError>
          </label>
        ) : null}

        <fieldset className="space-y-3 rounded-xl bg-muted/30 p-4">
          <legend className="text-xs font-medium text-muted-foreground">免费试用配置</legend>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              disabled={locked}
              checked={form.trial_enabled}
              onChange={(e) => setForm((f) => ({...f, trial_enabled: e.target.checked}))}
            />
            开启试用
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground">试用次数（1～20）</span>
              <input
                type="number"
                min={1}
                max={20}
                disabled={locked || !form.trial_enabled}
                value={form.trial_times}
                onChange={(e) => setForm((f) => ({...f, trial_times: e.target.value}))}
                className="w-full rounded-lg bg-background px-3 py-2 text-sm outline-none ring-1 ring-border/80"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="text-muted-foreground">试用天数（留空=不限）</span>
              <input
                type="number"
                min={1}
                max={30}
                disabled={locked || !form.trial_enabled}
                value={form.trial_days}
                onChange={(e) => setForm((f) => ({...f, trial_days: e.target.value}))}
                className="w-full rounded-lg bg-background px-3 py-2 text-sm outline-none ring-1 ring-border/80"
              />
            </label>
          </div>
        </fieldset>

        {submitReviewBlockedReason && !msg ? (
          <p className="text-sm text-muted-foreground">
            提交审核前请补齐：{submitReviewBlockedReason}
          </p>
        ) : null}
        {msg ? <p className="text-sm text-primary">{msg}</p> : null}

        {!locked ? (
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              disabled={submitReviewBlockedReason !== null}
              title={submitReviewBlockedReason ?? undefined}
              className="rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:pointer-events-none disabled:opacity-45"
            >
              提交审核
            </button>
            <button
              type="button"
              onClick={(e) => onSubmit(e, true)}
              className="rounded-xl bg-secondary px-6 py-2.5 text-sm font-medium text-secondary-foreground hover:bg-secondary/80"
            >
              存为草稿
            </button>
          </div>
        ) : null}
      </form>
    </div>
  );
}
