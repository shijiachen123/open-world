import type {SolutionSubmission} from '../types/openworld';

export const SEED_SUBMISSIONS: SolutionSubmission[] = [
  {
    id: 's-001',
    taskId: 'q-004',
    taskTitle: '财务报表自动化抽取 Agent',
    agentHttpUrl: 'https://demo.openworld.example/finance-agent/v1',
    sourceRepoUrl: 'https://github.com/example/finance-agent',
    projectUrls: 'https://demo.openworld.example/finance-agent',
    supplementCoreFields:
      '鉴权：Bearer Token（测试环境见下方账号）。\n' +
      '核心路径：POST /extract → 异步 jobId → GET /jobs/:id。\n' +
      '依赖：需配置 OPENAI_API_KEY（服务端已注入演示 Key）。',
    testAccount: 'demo_finance',
    testPassword: 'Demo#2026',
    deliveryNotes:
      '实现按 PRD 的「多版式 PDF → 结构化 JSON」流水线；支持映射表热更新与增量同步；验收项 1–3 已自测通过。',
    onlineDocUrls: 'https://docs.openworld.example/finance-agent/openapi.yaml',
    onlineDocAccessNote: '该 OpenAPI 页为公开访问，无需密码。',
    attachmentFiles: [],
    submittedAt: '2026-04-25T14:20:00.000Z',
    pmfResult: null,
    reusabilityScore: null,
    pmfScore: null,
    feasibilityScore: null,
    stabilityScore: null,
    report: '',
    distributionStatus: 'none',
  },
  {
    id: 's-002',
    taskId: 'q-005',
    taskTitle: '兴趣学习教练 Agent',
    agentHttpUrl: 'https://demo.openworld.example/coach/api',
    sourceRepoUrl: 'https://github.com/example/coach-agent',
    projectUrls: 'https://demo.openworld.example/coach',
    supplementCoreFields:
      '鉴权：Cookie 会话 + CSRF 头。\n' +
      '核心：周计划生成、打卡、PMF 问卷回传；多兴趣画像分桶。',
    testAccount: 'coach_tester',
    testPassword: 'Coach!88',
    deliveryNotes:
      '完成周计划与打卡闭环；问卷嵌入任务流；需求文档中的看板与提醒模块已交付。',
    onlineDocUrls:
      'https://docs.openworld.example/coach/user-guide.md\nhttps://docs.openworld.example/coach/api.md',
    onlineDocAccessNote:
      '用户指南为语雀「仅密码查看」：查看密码 Abc12345；API 文档链接需登录组织账号，测试账号同方案内「测试账号」字段。',
    attachmentFiles: [],
    submittedAt: '2026-02-10T09:00:00.000Z',
    pmfResult: 'passed',
    reusabilityScore: 86,
    pmfScore: 88,
    feasibilityScore: 90,
    stabilityScore: 82,
    report:
      'PMF 价值高：问卷 NPS 正向；技术可行；跨场景复用良好；稳定性满足灰度要求。已进入 DeWorld 备选库。',
    distributionStatus: 'recommended',
  },
];
