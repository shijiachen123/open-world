import type {PublicDeveloper} from '@/types/developer-public';

export const PUBLIC_DEVELOPERS: PublicDeveloper[] = [
  {
    handle: 'lin-wei',
    display_name: '林薇',
    headline: '全栈 · 企业任务流与平台自动化',
    avatar_url: 'https://i.pravatar.cc/256?img=47',
    skills: ['TypeScript', 'Python', 'Next.js', 'Rust'],
    tasks_completed: 186,
    rating_avg: 4.9,
    rating_count: 64,
    location: '上海',
    bio: '专注任务编排与 AI Agent 集成；曾主导多个 MagVerse 生态赏金交付闭环。',
    highlights: ['OpenWorld 核心贡献者', '12 个五星交付', '平台托管对账合作方'],
    portfolio: [
      {
        title: '多项目结算看板',
        description: '托管资金与验收节点聚合展示，服务需求方实时对账。',
        image_url: 'https://picsum.photos/seed/ow-lin1/800/500',
        tags: ['Next.js', '对账'],
      },
      {
        title: '任务大厅自动化验收',
        description: '平台事件与人工抽检混合流水线，降低纠纷率。',
        image_url: 'https://picsum.photos/seed/ow-lin2/800/500',
        tags: ['Agent', '审计'],
      },
    ],
  },
  {
    handle: 'marcus-chen',
    display_name: '陈墨',
    headline: '前端与动效 · 人才社区体验',
    avatar_url: 'https://i.pravatar.cc/256?img=12',
    skills: ['React', 'Motion', 'Tailwind', 'Design systems'],
    tasks_completed: 142,
    rating_avg: 4.8,
    rating_count: 51,
    location: '深圳',
    bio: '把复杂流程做成「一眼能懂」的界面；擅长 Dribbble 级落地与无障碍。',
    highlights: ['设计系统共建', 'WCAG 实践', '3 次社区黑客松评委'],
    portfolio: [
      {
        title: '人才档案时间线',
        description: '类 GitHub 贡献热力与作品集叙事布局。',
        image_url: 'https://picsum.photos/seed/ow-mc1/800/500',
        tags: ['UX', 'Storytelling'],
      },
      {
        title: '任务大厅动效规范',
        description: '微交互与加载态统一，提升需求方信任感。',
        image_url: 'https://picsum.photos/seed/ow-mc2/800/500',
        tags: ['Motion', 'A11y'],
      },
    ],
  },
  {
    handle: 'yuki-sato',
    display_name: '佐藤 雪',
    headline: 'ML 工程 · 评测与数据飞轮',
    avatar_url: 'https://i.pravatar.cc/256?img=32',
    skills: ['Python', 'PyTorch', 'Evals', 'Data pipelines'],
    tasks_completed: 98,
    rating_avg: 4.7,
    rating_count: 33,
    location: '东京 / 远程',
    bio: '构建可复现评测集与自动化回归，帮助需求方量化 Agent 迭代。',
    highlights: ['Kaggle Master', '企业 RAG 落地', '开源评测工具维护者'],
    portfolio: [
      {
        title: 'Agent 回归评测台',
        description: '多版本对比与指标看板，对接任务大厅交付物。',
        image_url: 'https://picsum.photos/seed/ow-ys1/800/500',
        tags: ['Evals', 'Dashboard'],
      },
    ],
  },
  {
    handle: 'diego-ruiz',
    display_name: 'Diego Ruiz',
    headline: '后端 · 资金托管与合规风控',
    avatar_url: 'https://i.pravatar.cc/256?img=60',
    skills: ['TypeScript', 'PostgreSQL', 'Security', 'Compliance'],
    tasks_completed: 74,
    rating_avg: 5.0,
    rating_count: 28,
    location: '远程 · UTC-3',
    bio: '从合规与风控视角设计托管与分账；擅长赏金任务中的边界条件与升级路径。',
    highlights: ['支付风控顾问', '2 次平台资金应急演练'],
    portfolio: [
      {
        title: '托管分账配置模板',
        description: '可暂停、可审计的分账策略，用于生态赏金托管。',
        image_url: 'https://picsum.photos/seed/ow-dr1/800/500',
        tags: ['Ledger', 'Security'],
      },
    ],
  },
  {
    handle: 'amara-okafor',
    display_name: 'Amara Okafor',
    headline: '产品 · 需求拆解与里程碑治理',
    avatar_url: 'https://i.pravatar.cc/256?img=25',
    skills: ['PRD', 'Roadmap', 'Stakeholder mgmt', 'Metrics'],
    tasks_completed: 56,
    rating_avg: 4.85,
    rating_count: 22,
    location: '拉各斯 / 远程',
    bio: '把模糊需求落成可验收里程碑；擅长连接需求方与交付团队。',
    highlights: ['B2B SaaS PM', '开源项目 Maintainer 顾问'],
    portfolio: [
      {
        title: '赏金里程碑模板库',
        description: '可复用验收清单与风险登记，缩短对齐周期。',
        image_url: 'https://picsum.photos/seed/ow-ao1/800/500',
        tags: ['PM', 'Templates'],
      },
    ],
  },
];

export const DEVELOPER_HANDLES = PUBLIC_DEVELOPERS.map((d) => d.handle);

export function listPublicDevelopers(): PublicDeveloper[] {
  return [...PUBLIC_DEVELOPERS];
}

export function getDeveloperByHandle(handle: string): PublicDeveloper | undefined {
  const h = handle.trim().toLowerCase();
  return PUBLIC_DEVELOPERS.find((d) => d.handle.toLowerCase() === h);
}

export function formatDeveloperRating(avg: number, count: number): string {
  return `${avg.toFixed(1)} · ${count} 条评价`;
}
