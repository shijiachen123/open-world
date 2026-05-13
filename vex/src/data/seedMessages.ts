import type {AppMessage} from '../types/openworld';

export const SEED_MESSAGES: AppMessage[] = [
  {
    id: 'm-1',
    title: '任务「财务报表自动化抽取 Agent」待验收',
    body: '您提交的方案已进入平台与验证节点评估队列，请留意后续结论与优化建议。',
    createdAt: '2026-04-26T10:00:00.000Z',
    read: false,
    category: 'task',
    taskId: 'q-004',
  },
  {
    id: 'm-2',
    title: '赏金已结算至平台余额',
    body: '任务 q-005 验收通过，12,000 元已计入您的可提现余额，可在收益管理中查看明细。',
    createdAt: '2026-02-12T16:30:00.000Z',
    read: true,
    category: 'payout',
    taskId: 'q-005',
  },
  {
    id: 'm-3',
    title: '系统公告：验证节点排班更新',
    body: '本周 PMF 人工评审窗口为周二、周四 14:00–18:00（UTC+8）。',
    createdAt: '2026-05-05T08:00:00.000Z',
    read: false,
    category: 'system',
  },
  {
    id: 'm-4',
    title: '私信 · 平台管理员',
    body: '关于你提交的方案，请查看评估备注中的补充说明。',
    createdAt: '2026-05-06T11:20:00.000Z',
    read: false,
    category: 'dm',
    taskId: 'q-003',
  },
];
