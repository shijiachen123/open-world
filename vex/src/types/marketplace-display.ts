import type {AgentRecord} from './marketplace-prd';

/** 货架卡片 / 详情展示用扩展字段 */
export type ShelfAgent = AgentRecord & {
  developer_display_name: string;
  developer_avatar_url: string;
  rating_avg: number | null;
  subscriber_count: number;
  review_count: number;
  /** PRD 分类导航 */
  category: string;
  contest_badge?: boolean;
};
