import type {ContestRecord, ContestEntryRecord} from '@/types/marketplace-prd';
import {DEMO_DEVELOPER_ID} from '@/data/seedMarketplace';

export const CONTESTS: ContestRecord[] = [
  {
    id: 'ct-platform-01',
    creator_id: 'platform',
    creator_type: 'platform',
    title: '官方赛 · 多 Agent 协作调度框架',
    description:
      '命题：设计可编排子 Agent 的调度框架，支持失败重试与观测指标导出。评审侧重鲁棒性与可复用配置。',
    prize_pool: 80000,
    prize_distribution: {'1': 50, '2': 30, '3': 20},
    register_deadline: '2026-06-01',
    submit_deadline: '2026-06-15',
    judge_start: '2026-06-16',
    judge_end: '2026-06-21',
    result_at: '2026-06-22',
    status: 'developing',
  },
  {
    id: 'ct-user-42',
    creator_id: 'user-demo-1',
    creator_type: 'user',
    title: '用户定制赛 · 电商退换货话术 Agent',
    description:
      '需要根据售后政策生成合规话术，支持多轮澄清与情绪安抚。',
    prize_pool: 12000,
    prize_distribution: {'1': 45, '2': 35, '3': 20},
    register_deadline: '2026-05-20',
    submit_deadline: '2026-06-05',
    judge_start: '2026-06-06',
    judge_end: '2026-06-11',
    result_at: '2026-06-12',
    status: 'open',
  },
  {
    id: 'ct-finished-99',
    creator_id: 'platform',
    creator_type: 'platform',
    title: '春季赛 · 数据分析助手（已结束）',
    description: '自然语言查询业务指标，本期已公示结果。',
    prize_pool: 50000,
    prize_distribution: {'1': 50, '2': 30, '3': 20},
    register_deadline: '2026-02-01',
    submit_deadline: '2026-02-20',
    judge_start: '2026-02-21',
    judge_end: '2026-02-26',
    result_at: '2026-02-27',
    status: 'finished',
  },
];

export const CONTEST_ENTRIES: ContestEntryRecord[] = [
  {
    id: 'en-1',
    contest_id: 'ct-platform-01',
    developer_id: DEMO_DEVELOPER_ID,
    agent_name: '编排内核 Alpha',
    description: '基于 DAG 的可视化编排与 OpenTelemetry 导出。',
    api_endpoint: 'https://api.example.com/contest/alpha',
    demo_url: 'https://demo.example.com/alpha',
    submitted_at: '2026-06-10T12:00:00.000Z',
    score_expert: null,
    score_vote: null,
    score_data: null,
    score_total: null,
    rank: null,
  },
];

export function getContest(id: string): ContestRecord | undefined {
  return CONTESTS.find((c) => c.id === id);
}

export function listContestEntries(contestId: string): ContestEntryRecord[] {
  return CONTEST_ENTRIES.filter((e) => e.contest_id === contestId);
}

export function listContests(): ContestRecord[] {
  return [...CONTESTS];
}

export function listActiveContests(): ContestRecord[] {
  return CONTESTS.filter((c) => c.status === 'open' || c.status === 'developing' || c.status === 'judging');
}

export function listFinishedContests(): ContestRecord[] {
  return CONTESTS.filter((c) => c.status === 'finished').sort(
    (a, b) => new Date(b.result_at).getTime() - new Date(a.result_at).getTime(),
  );
}

