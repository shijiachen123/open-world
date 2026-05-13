import type {SubscriptionRecord} from '@/types/marketplace-prd';

/** 用户订阅（占位用户 ID） */
export const DEMO_USER_ID = 'user-demo-001';

export const DEMO_SUBSCRIPTIONS: (SubscriptionRecord & {agent_name: string})[] = [
  {
    id: 'sub-1',
    user_id: DEMO_USER_ID,
    agent_id: 'ag-rag-crm',
    agent_name: '客服场景 RAG Agent',
    plan_type: 'monthly',
    price_paid: 299,
    started_at: '2026-04-01T08:00:00.000Z',
    expires_at: '2026-07-01T08:00:00.000Z',
    auto_renew: true,
    status: 'active',
  },
  {
    id: 'sub-2',
    user_id: DEMO_USER_ID,
    agent_id: 'ag-writing-os',
    agent_name: '长文写作编排 Agent',
    plan_type: 'yearly',
    price_paid: 1990,
    started_at: '2026-01-10T12:00:00.000Z',
    expires_at: '2027-01-10T12:00:00.000Z',
    auto_renew: false,
    status: 'active',
  },
];

/** 收藏 Agent ID */
export const DEMO_FAVORITE_AGENT_IDS = ['ag-sql-copilot', 'ag-meeting-notes', 'ag-code-review'];
