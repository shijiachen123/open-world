import type {TaskType} from '@/types/openworld';

export type AgentTaskCategory = {
  id: string;
  label: string;
  taskType: TaskType;
};

/** UI 分类 → 既有 TaskType */
export const AGENT_TASK_CATEGORIES: AgentTaskCategory[] = [
  {id: 'workflow', label: '工作流自动化', taskType: 'b2b_plugin'},
  {id: 'agent_custom', label: 'Agent 定制', taskType: 'c2c_agent'},
  {id: 'rag', label: '数据 / RAG', taskType: 'b2b_plugin'},
  {id: 'integration', label: '集成对接', taskType: 'b2b_plugin'},
  {id: 'other', label: '其他', taskType: 'c2c_agent'},
];

export const LLM_MODEL_OPTIONS = ['不限', 'GPT-4o', 'Claude', '通义千问', 'DeepSeek', 'Gemini'] as const;

export const MAX_BIDDER_OPTIONS = ['5 人', '10 人（推荐）', '20 人', '不限'] as const;

export const DEVELOPER_THRESHOLD_OPTIONS = ['无门槛', '需实名认证', '需作品集审核'] as const;

/** 推荐节奏预设：招募 / 开发 / 验收（天） */
export const TIMELINE_PRESETS = {
  small: {recruit: 2, dev: 6, accept: 2, label: '小型 10 天'},
  medium: {recruit: 7, dev: 18, accept: 3, label: '中型 28 天'},
  large: {recruit: 14, dev: 35, accept: 8, label: '大型 57 天'},
} as const;

/** 发布表单保存草稿成功后派发，供工作区草稿箱刷新列表 */
export const AGENT_TASK_DRAFT_SAVED_EVENT = 'openworld:agent-task-draft-saved';

/**
 * 工作区「草稿箱 → 继续编辑」派发。
 * `detail.draftId` 为 Supabase `agent_task_drafts.id`。
 */
export const WORKSPACE_LOAD_AGENT_TASK_DRAFT_EVENT = 'openworld:workspace-load-draft';

/** 已上传到 Storage 的参考资料（仅存路径与元数据） */
export type AgentTaskReferenceDraft = {
  path: string;
  fileName: string;
  mimeType?: string;
  size?: number;
};

/** 与表单字段一致；存入 Supabase JSON 时不含 savedAt（用 updated_at） */
export type AgentTaskDraftPayload = {
  title: string;
  categoryId: string;
  llmModel: string;
  description: string;
  acceptanceItems: string[];
  bountyAmount: number;
  recruitDays: number;
  devDays: number;
  acceptDays: number;
  maxBidders: string;
  developerThreshold: string;
  skillTags: string[];
  /** 任务卡片封面（公共桶 URL） */
  coverImageUrl?: string;
  /** 云端参考资料（Supabase Storage `agent-task-references`） */
  referenceAttachments?: AgentTaskReferenceDraft[];
};

/** @deprecated 仅兼容旧命名；与 AgentTaskDraftPayload 相同 */
export type AgentTaskDraft = AgentTaskDraftPayload & {
  /** 仅 UI 展示用（毫秒），来自服务端时用 updated_at 换算 */
  savedAt?: number;
};

export function sanitizeAgentTaskDraftPayload(draft: AgentTaskDraftPayload): AgentTaskDraftPayload {
  const referenceAttachments = Array.isArray(draft.referenceAttachments)
    ? draft.referenceAttachments
        .map((r) => ({
          path: typeof r.path === 'string' ? r.path.trim() : '',
          fileName: typeof r.fileName === 'string' ? r.fileName.trim() : '',
          mimeType: r.mimeType != null ? String(r.mimeType) : undefined,
          size: typeof r.size === 'number' && Number.isFinite(r.size) ? r.size : undefined,
        }))
        .filter((r) => r.path.length > 0 && r.fileName.length > 0)
    : [];

  const coverImageUrl =
    typeof draft.coverImageUrl === 'string' ? draft.coverImageUrl.trim() : undefined;

  return {
    ...draft,
    coverImageUrl: coverImageUrl || undefined,
    bountyAmount: Number.isFinite(draft.bountyAmount) ? draft.bountyAmount : 0,
    recruitDays: Number.isFinite(draft.recruitDays) ? Math.max(1, draft.recruitDays) : 1,
    devDays: Number.isFinite(draft.devDays) ? Math.max(1, draft.devDays) : 1,
    acceptDays: Number.isFinite(draft.acceptDays) ? Math.max(1, draft.acceptDays) : 1,
    acceptanceItems: Array.isArray(draft.acceptanceItems) ? draft.acceptanceItems : [''],
    skillTags: Array.isArray(draft.skillTags) ? draft.skillTags : [],
    referenceAttachments,
  };
}
