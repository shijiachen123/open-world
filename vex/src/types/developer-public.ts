/**
 * 公开展示的开发者档案（种子数据；可接 Supabase profiles）。
 */
export type DeveloperPortfolioItem = {
  title: string;
  description: string;
  image_url: string;
  tags?: string[];
};

export type PublicDeveloper = {
  handle: string;
  display_name: string;
  headline: string;
  avatar_url: string;
  skills: string[];
  tasks_completed: number;
  /** 0–5 */
  rating_avg: number;
  rating_count: number;
  location?: string;
  bio: string;
  highlights: string[];
  portfolio: DeveloperPortfolioItem[];
};
