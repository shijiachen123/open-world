import type {ShelfAgent} from '@/types/marketplace-display';

/** 绑定开发者 ID：用于「我的 Agent」筛选 */
export const DEMO_DEVELOPER_ID = 'dev-ow-01';

export const SHELF_AGENTS: ShelfAgent[] = [
  {
    id: 'ag-rag-crm',
    developer_id: DEMO_DEVELOPER_ID,
    name: '客服场景 RAG Agent',
    slug: 'rag-crm-assistant',
    summary: '多轮对话 + 知识库检索，可嵌入 CRM，支持工单摘要。',
    description:
      '## 能力概述\n\n面向 B 端客服场景，对接企业知识库与工单系统。\n\n### 适用场景\n- 售前常见问题自动应答\n- 售后工单初筛与摘要\n\n### 接入说明\n提供 HTTPS API，需在控制台配置 OAuth Client。',
    tags: ['RAG', 'LangChain', 'B2B'],
    scenes: ['客服', '知识库'],
    category: '客服',
    cover_image_url:
      'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=1200&q=80',
    demo_video_url: null,
    api_endpoint: 'https://api.example.com/v1/agents/rag-crm',
    integration_mode: 'api',
    pricing_mode: 'monthly',
    price: 299,
    trial_enabled: true,
    trial_times: 5,
    trial_days: 14,
    status: 'approved',
    created_at: '2026-03-01T10:00:00.000Z',
    updated_at: '2026-04-15T08:00:00.000Z',
    approved_at: '2026-03-05T12:00:00.000Z',
    developer_display_name: 'OpenWorld Labs',
    developer_avatar_url: 'https://i.pravatar.cc/96?u=owlabs',
    rating_avg: 4.7,
    subscriber_count: 1280,
    review_count: 42,
    contest_badge: true,
  },
  {
    id: 'ag-writing-os',
    developer_id: 'dev-ow-02',
    name: '长文写作编排 Agent',
    slug: 'longform-writing',
    summary: '大纲 → 章节扩写 → 风格统一，适合自媒体与运营文案。',
    description:
      '支持 Markdown 导出与多版本对比。可限制试用用户的单次字数。',
    tags: ['写作', '内容', 'LLM'],
    scenes: ['自媒体', '运营'],
    category: '内容创作',
    cover_image_url: 'https://images.unsplash.com/photo-1485988412941-77a35537dae4?w=1200&q=80',
    demo_video_url: null,
    api_endpoint: 'https://api.example.com/v1/agents/write',
    integration_mode: 'embed',
    pricing_mode: 'yearly',
    price: 1990,
    trial_enabled: true,
    trial_times: 3,
    trial_days: null,
    status: 'approved',
    created_at: '2026-02-10T09:00:00.000Z',
    updated_at: '2026-05-01T11:00:00.000Z',
    approved_at: '2026-02-12T15:00:00.000Z',
    developer_display_name: '码字工坊',
    developer_avatar_url: 'https://i.pravatar.cc/96?u=write',
    rating_avg: 4.5,
    subscriber_count: 856,
    review_count: 28,
  },
  {
    id: 'ag-sql-copilot',
    developer_id: 'dev-ow-03',
    name: '自然语言转 SQL',
    slug: 'nl2sql-copilot',
    summary: '对接数据仓库 schema，生成可审计 SQL 与安全校验。',
    tags: ['SQL', '数据分析', '安全'],
    scenes: ['BI', '报表'],
    category: '数据分析',
    description:
      '基于语义层的 NL2SQL，支持 ClickHouse / BigQuery 方言。订阅后可导出审计日志。',
    cover_image_url: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1200&q=80',
    demo_video_url: null,
    api_endpoint: 'https://api.example.com/v1/agents/nl2sql',
    integration_mode: 'api',
    pricing_mode: 'usage',
    price: 0.08,
    trial_enabled: true,
    trial_times: 20,
    trial_days: 30,
    status: 'approved',
    created_at: '2026-04-01T08:00:00.000Z',
    updated_at: '2026-04-28T10:00:00.000Z',
    approved_at: '2026-04-03T09:00:00.000Z',
    developer_display_name: '数据北极星',
    developer_avatar_url: 'https://i.pravatar.cc/96?u=data',
    rating_avg: null,
    subscriber_count: 210,
    review_count: 0,
  },
  {
    id: 'ag-code-review',
    developer_id: DEMO_DEVELOPER_ID,
    name: 'PR 代码评审助手',
    slug: 'pr-review-bot',
    summary: 'Diff 级风险提示、测试建议与变更摘要，接入 GitHub/GitLab。',
    tags: ['编程', 'DevOps', '静态分析'],
    scenes: ['代码评审', 'CI'],
    category: '编程辅助',
    description:
      'Webhook 触发，输出结构化 JSON 报告；买断套餐支持私有化路由。',
    cover_image_url: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1200&q=80',
    demo_video_url: null,
    api_endpoint: 'https://api.example.com/v1/agents/pr-review',
    integration_mode: 'webhook',
    pricing_mode: 'buyout',
    price: 3999,
    trial_enabled: false,
    trial_times: null,
    trial_days: null,
    status: 'approved',
    created_at: '2026-01-20T12:00:00.000Z',
    updated_at: '2026-05-02T14:00:00.000Z',
    approved_at: '2026-01-22T16:00:00.000Z',
    developer_display_name: 'OpenWorld Labs',
    developer_avatar_url: 'https://i.pravatar.cc/96?u=owlabs',
    rating_avg: 4.9,
    subscriber_count: 3400,
    review_count: 118,
    contest_badge: true,
  },
  {
    id: 'ag-study-coach',
    developer_id: 'dev-ow-04',
    name: '学习计划教练',
    slug: 'study-coach',
    summary: '根据目标拆解周计划，打卡提醒与进度复盘。',
    tags: ['教育', '打卡', '提醒'],
    scenes: ['K12', '职业教育'],
    category: '教育',
    description:
      '支持导入课表与题库链接；试用用户不可导出 PDF。',
    cover_image_url: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=1200&q=80',
    demo_video_url: null,
    api_endpoint: 'https://api.example.com/v1/agents/study',
    integration_mode: 'api',
    pricing_mode: 'free',
    price: null,
    trial_enabled: true,
    trial_times: 10,
    trial_days: null,
    status: 'approved',
    created_at: '2026-04-10T07:00:00.000Z',
    updated_at: '2026-04-29T09:00:00.000Z',
    approved_at: '2026-04-11T10:00:00.000Z',
    developer_display_name: '学而教育',
    developer_avatar_url: 'https://i.pravatar.cc/96?u=edu',
    rating_avg: 4.2,
    subscriber_count: 6200,
    review_count: 310,
  },
  {
    id: 'ag-meeting-notes',
    developer_id: 'dev-ow-05',
    name: '会议纪要与待办提取',
    slug: 'meeting-notes',
    summary: '音频转写 + 决议条目提取，同步飞书/钉钉文档。',
    tags: ['语音', '协同', '摘要'],
    scenes: ['办公', '项目管理'],
    category: '其他',
    description:
      'Webhooks 回写文档链接；按调用量计费，适合间歇性会议场景。',
    cover_image_url: 'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?w=1200&q=80',
    demo_video_url: null,
    api_endpoint: 'https://api.example.com/v1/agents/meeting',
    integration_mode: 'webhook',
    pricing_mode: 'monthly',
    price: 129,
    trial_enabled: true,
    trial_times: 3,
    trial_days: 7,
    status: 'approved',
    created_at: '2026-03-28T06:00:00.000Z',
    updated_at: '2026-05-03T05:00:00.000Z',
    approved_at: '2026-03-29T08:00:00.000Z',
    developer_display_name: '声纹工场',
    developer_avatar_url: 'https://i.pravatar.cc/96?u=meet',
    rating_avg: 4.0,
    subscriber_count: 445,
    review_count: 17,
  },
  {
    id: 'ag-draft-internal',
    developer_id: DEMO_DEVELOPER_ID,
    name: '内部测试中 Agent（草稿）',
    slug: 'draft-internal',
    summary: '仅供开发者工作台可见。',
    description: '草稿状态不应出现在货架。',
    tags: ['测试'],
    scenes: ['其他'],
    category: '其他',
    cover_image_url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=1200&q=80',
    demo_video_url: null,
    api_endpoint: 'https://api.example.com/v1/agents/draft',
    integration_mode: 'api',
    pricing_mode: 'monthly',
    price: 99,
    trial_enabled: true,
    trial_times: 3,
    trial_days: null,
    status: 'draft',
    created_at: '2026-05-06T12:00:00.000Z',
    updated_at: '2026-05-06T12:00:00.000Z',
    approved_at: null,
    developer_display_name: 'OpenWorld Labs',
    developer_avatar_url: 'https://i.pravatar.cc/96?u=owlabs',
    rating_avg: null,
    subscriber_count: 0,
    review_count: 0,
  },
  {
    id: 'ag-review-queue',
    developer_id: DEMO_DEVELOPER_ID,
    name: '排队审核队列 Agent',
    slug: 'review-queue-sample',
    summary: '审核中队列。',
    description: '审核中状态只在开发者中心展示。',
    tags: ['测试'],
    scenes: ['其他'],
    category: '其他',
    cover_image_url: 'https://images.unsplash.com/photo-1555949963-aa79dcee981c?w=1200&q=80',
    demo_video_url: null,
    api_endpoint: 'https://api.example.com/v1/agents/review-me',
    integration_mode: 'api',
    pricing_mode: 'free',
    price: null,
    trial_enabled: true,
    trial_times: 3,
    trial_days: null,
    status: 'reviewing',
    created_at: '2026-05-07T08:00:00.000Z',
    updated_at: '2026-05-07T08:00:00.000Z',
    approved_at: null,
    developer_display_name: 'OpenWorld Labs',
    developer_avatar_url: 'https://i.pravatar.cc/96?u=owlabs',
    rating_avg: null,
    subscriber_count: 0,
    review_count: 0,
  },
];

const CATEGORIES = ['全部', '内容创作', '数据分析', '编程辅助', '客服', '教育', '其他'] as const;

export function listShelfCategories(): string[] {
  return [...CATEGORIES];
}

export function listApprovedShelfAgents(): ShelfAgent[] {
  return SHELF_AGENTS.filter((a) => a.status === 'approved');
}

export function getShelfAgent(id: string): ShelfAgent | undefined {
  return SHELF_AGENTS.find((a) => a.id === id || a.slug === id);
}

export function listAgentsByDeveloper(developerId: string): ShelfAgent[] {
  return SHELF_AGENTS.filter((a) => a.developer_id === developerId);
}

export function listSimilarAgents(agent: ShelfAgent, limit = 6): ShelfAgent[] {
  return listApprovedShelfAgents()
    .filter((a) => a.id !== agent.id && a.category === agent.category)
    .slice(0, limit);
}

export type SortMode = 'recommended' | 'newest' | 'hot' | 'rating';

export function filterAndSortShelfAgents(
  agents: ShelfAgent[],
  opts: {
    query: string;
    category: string;
    sort: SortMode;
    minRating?: number | null;
  },
): ShelfAgent[] {
  let list = [...agents];
  const q = opts.query.trim().toLowerCase();
  if (q) {
    list = list.filter((a) => {
      const blob = `${a.name} ${a.summary} ${a.description} ${a.tags.join(' ')}`.toLowerCase();
      return blob.includes(q);
    });
  }
  if (opts.category && opts.category !== '全部') {
    list = list.filter((a) => a.category === opts.category);
  }
  const minRating = opts.minRating;
  if (minRating != null) {
    list = list.filter((a) => a.rating_avg != null && a.rating_avg >= minRating);
  }

  switch (opts.sort) {
    case 'newest':
      list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      break;
    case 'hot':
      list.sort((a, b) => b.subscriber_count - a.subscriber_count);
      break;
    case 'rating':
      list.sort((a, b) => (b.rating_avg ?? -1) - (a.rating_avg ?? -1));
      break;
    case 'recommended':
    default:
      list.sort((a, b) => {
        const scoreA = (a.rating_avg ?? 3) * Math.log1p(a.subscriber_count);
        const scoreB = (b.rating_avg ?? 3) * Math.log1p(b.subscriber_count);
        return scoreB - scoreA;
      });
      break;
  }
  return list;
}
