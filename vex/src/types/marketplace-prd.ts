/**
 * PRD：Agent 货架订阅 + 竞赛排行 — 领域类型（与后端表结构对齐）
 */

/** agents.status */
export type AgentListingStatus = 'draft' | 'reviewing' | 'approved' | 'rejected';

/** agents.pricing_mode（完全免费一旦选定不可单独改付费，需重新审核） */
export type AgentPricingMode = 'free' | 'monthly' | 'yearly' | 'buyout' | 'usage';

/** Agent 接入方式 */
export type AgentIntegrationMode = 'api' | 'embed' | 'webhook';

/** contests.status */
export type ContestStatus =
  | 'draft'
  | 'reviewing'
  | 'open'
  | 'developing'
  | 'judging'
  | 'finished';

/** contests.creator_type */
export type ContestCreatorType = 'platform' | 'user';

/** subscriptions.plan_type */
export type SubscriptionPlanType = 'monthly' | 'yearly' | 'buyout' | 'usage';

/** subscriptions.status */
export type SubscriptionStatus = 'active' | 'expired' | 'cancelled' | 'refunded';

/** developer_revenue.settlement_status（示意） */
export type RevenueSettlementStatus = 'pending' | 'settled' | 'paid';

export interface AgentRecord {
  id: string;
  developer_id: string;
  name: string;
  slug: string;
  description: string;
  summary: string;
  tags: string[];
  scenes: string[];
  cover_image_url: string;
  demo_video_url: string | null;
  api_endpoint: string;
  integration_mode: AgentIntegrationMode;
  pricing_mode: AgentPricingMode;
  price: number | null;
  trial_enabled: boolean;
  trial_times: number | null;
  trial_days: number | null;
  status: AgentListingStatus;
  created_at: string;
  updated_at: string;
  approved_at: string | null;
}

export interface SubscriptionRecord {
  id: string;
  user_id: string;
  agent_id: string;
  plan_type: SubscriptionPlanType;
  price_paid: number;
  started_at: string;
  expires_at: string | null;
  auto_renew: boolean;
  status: SubscriptionStatus;
}

export interface ContestRecord {
  id: string;
  creator_id: string;
  creator_type: ContestCreatorType;
  title: string;
  description: string;
  prize_pool: number;
  prize_distribution: Record<string, number>;
  register_deadline: string;
  submit_deadline: string;
  judge_start: string;
  judge_end: string;
  result_at: string;
  status: ContestStatus;
}

export interface ContestEntryRecord {
  id: string;
  contest_id: string;
  developer_id: string;
  agent_name: string;
  description: string;
  api_endpoint: string;
  demo_url: string | null;
  submitted_at: string | null;
  score_expert: number | null;
  score_vote: number | null;
  score_data: number | null;
  score_total: number | null;
  rank: number | null;
}

export interface ReviewRecord {
  id: string;
  user_id: string;
  agent_id: string;
  rating: 1 | 2 | 3 | 4 | 5;
  content: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface DeveloperRevenueRecord {
  id: string;
  developer_id: string;
  agent_id: string;
  order_id: string;
  gross_amount: number;
  platform_fee: number;
  net_amount: number;
  settlement_status: RevenueSettlementStatus;
  settled_at: string | null;
}
