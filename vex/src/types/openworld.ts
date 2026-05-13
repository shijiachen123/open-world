export type UserRole = 'requester' | 'developer' | 'admin' | 'validator';

export type TaskType = 'b2b_plugin' | 'c2c_agent' | 'hackathon';

/** 待领取 → 开发中 → 待验收 → 待结算 → 已完成 / 已取消（验收通过后待发单人打款再结案） */
export type TaskStatus =
  | 'pending_claim'
  | 'in_progress'
  | 'pending_review'
  | 'pending_settlement'
  | 'completed'
  | 'cancelled';

/** 任务参考资料（Supabase Storage 路径，需签名 URL 下载） */
export type QuestTaskReference = {
  path: string;
  fileName: string;
};

/** 接单方「方案提交」写入库的验收信息（HTTP 链接 + 说明 + 测试账号等） */
export type SolutionDeliveryMeta = {
  agentHttpUrl?: string;
  sourceRepoUrl?: string;
  /** 多行，每行一条 http(s) 链接（Demo、部署页等） */
  projectUrls?: string;
  supplementCoreFields?: string;
  deliveryNotes?: string;
  onlineDocUrls?: string;
  onlineDocAccessNote?: string;
  testAccount?: string;
  testPassword?: string;
};

export interface QuestTask {
  id: string;
  type: TaskType;
  title: string;
  description: string;
  acceptanceCriteria: string;
  deadline: string;
  bountyAmount: number;
  bountyCurrency: string;
  /** 发布前锁定赏金（PRD） */
  bountyLocked: boolean;
  tags: string[];
  status: TaskStatus;
  createdAt: string;
  hackathonSponsor?: string;
  hackathonPrizePool?: number;
  /** 生态复用价值 0–100，用于任务大厅精选栏排序 */
  reuseScore?: number;
  /** 新手友好度 0–100 */
  beginnerScore?: number;
  /** 发单人（招标人）auth user id；用于大厅卡片头像回退 */
  publisherId?: string;
  /** 招标人个人资料头像 URL（大厅 RPC 写入） */
  publisherAvatarUrl?: string | null;
  /**
   * 任务大厅卡片：按最早投标顺序的前三名「领取/投标者」头像 URL（空串表示无图、用 UI 回退）。
   * 不含招标人；无投标且无人直接接单时为空数组，卡片不展示头像行。
   */
  hallClaimantAvatarUrls?: string[];
  /** 与当前登录用户在任务大厅「我的」筛选中的关系 */
  viewerRelation?: 'published' | 'claimed';
  /**
   * 当前用户对该任务有一条 status=pending 的投标（待需求方同意 / 拒绝）；
   * 为 true 时不应再展示「领取任务」入口。
   */
  viewerHasPendingBid?: boolean;
  /** 当前接单开发者（Supabase auth user id）；单人接单 */
  assigneeId?: string | null;
  /** 接单时写入：注册账号标识（邮箱 @ 前段 / 钱包等，对应库列 assignee_display_name） */
  assigneeDisplayName?: string | null;
  /** 个人中心「显示名」快照（库列 assignee_profile_name；保存资料后会同步） */
  assigneeProfileDisplayName?: string | null;
  /** 行更新时间（用于详情等展示） */
  updatedAt?: string;
  /** 发布时一并记录的云端附件路径 */
  referenceAttachments?: QuestTaskReference[];
  /** 接单方方案提交附件（接口说明、Markdown 等） */
  solutionAttachments?: QuestTaskReference[];
  /** 接单方方案提交的链接与说明（库列 solution_delivery_meta） */
  solutionDeliveryMeta?: SolutionDeliveryMeta;
  /** 招募 / 开发 / 验收 各阶段天数（与发布表单一致） */
  recruitDays?: number;
  devDays?: number;
  acceptDays?: number;
  /** 任务卡片顶部配图（Storage 公共桶 HTTPS URL） */
  coverImageUrl?: string;
  /**
   * 已接单开发者人数；当前库为单人接单（assignee_id），仅为 0 或 1。
   * 发布方在「我的任务」里用作报名人数展示。
   */
  claimedDeveloperCount?: number;
  /**
   * 任务进入「开发中」的实际时刻（领取或投标中标时写入）。
   * 阶段时间线用其提前结束「招募」并顺延开发/验收推算。
   */
  inProgressAt?: string | null;
  /** 赏金结算完成时刻（进入 completed 时由 RPC 写入） */
  settledAt?: string | null;
}

/** 任务投标记录（库表 agent_task_bids） */
export type AgentTaskBidStatus = 'pending' | 'accepted' | 'rejected';

export type QuestTaskBid = {
  id: string;
  taskId: string;
  bidderId: string;
  proposalPath: string;
  proposalFileName: string;
  demoUrl: string | null;
  status: AgentTaskBidStatus;
  bidderDisplayName: string | null;
  bidderProfileDisplayName: string | null;
  createdAt: string;
  updatedAt: string;
};

/** 开发 / 验收阶段协作记录（库表 agent_task_progress_events） */
export type QuestTaskProgressEvent = {
  id: string;
  taskId: string;
  authorId: string;
  body: string;
  linkUrl: string | null;
  createdAt: string;
};

/** 资料页顶部背景：渐变（默认）/ 纯色 / 上传图片（data URL） */
export type ProfileBannerMode = 'gradient' | 'solid' | 'image';

export interface DeveloperProfile {
  displayName: string;
  /** 展示用 @handle，不含 @ */
  handle: string;
  headline: string;
  techStacks: string[];
  hackathonWins: string;
  bio: string;
  portfolioLinks: string[];
  completedCount: number;
  rating: number;
  ratingCount: number;
  location: string;
  highlights: string[];
  bannerMode: ProfileBannerMode;
  /** bannerMode === 'solid' 时使用 */
  bannerSolidColor: string;
  /** bannerMode === 'image' 时使用（data URL 或 https 外链） */
  bannerImageUrl: string | null;
  /** 覆盖展示头像；空则使用登录账号头像或注册默认随机头像套系 */
  profileAvatarUrl: string | null;
  /**
   * 注册时写入的默认头像套系索引 0–9（对应 `public/avatars/openworld-default-avatars.png` 雪碧图）。
   * 未设置时由客户端按 userId 稳定回退到某一格。
   */
  registerAvatarStyleIndex?: number;
}

export type PMFResult = 'passed' | 'pending_improvement' | 'failed';

export type DistributionStatus = 'none' | 'candidate_library' | 'recommended';

export interface SolutionSubmission {
  id: string;
  taskId: string;
  taskTitle: string;
  /** Agent 可调用的 HTTP 根地址或入口 URL */
  agentHttpUrl: string;
  /** 源码仓库地址（通常为 GitHub HTTPS） */
  sourceRepoUrl: string;
  /** 项目 / Demo 等其它 http(s) 地址，每行一条；非必填 */
  projectUrls: string;
  /** 补充核心字段：鉴权方式、关键路径、环境依赖等，便于发单人快速理解 */
  supplementCoreFields: string;
  /** 发单人验收时用于实际登录体验的测试账号 */
  testAccount: string;
  testPassword: string;
  /** 交付说明：做了什么、覆盖了哪些需求点，便于对照验收标准 */
  deliveryNotes: string;
  /** 在线文档地址：每行一条 HTTPS（语雀、Notion、Swagger、托管 Markdown 等）；非必填 */
  onlineDocUrls: string;
  /** 在线文档访问方式：查看密码、提取码、需登录说明、按链接顺序对应密码等；非必填 */
  onlineDocAccessNote: string;
  /** 已上传至 agent-task-references 的附件（与任务行 solution_attachments 同步） */
  attachmentFiles: {path: string; fileName: string}[];
  submittedAt: string;
  pmfResult: PMFResult | null;
  reusabilityScore: number | null;
  pmfScore: number | null;
  feasibilityScore: number | null;
  stabilityScore: number | null;
  report: string;
  distributionStatus: DistributionStatus;
}

export interface AppMessage {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  category: 'task' | 'pmf' | 'payout' | 'system' | 'dm';
  /** 关联任务，用于跳转任务大厅锚点与「关联任务」行 */
  taskId?: string | null;
}

export interface PublishTaskInput {
  type: TaskType;
  title: string;
  description: string;
  acceptanceCriteria: string;
  deadline: string;
  bountyAmount: number;
  tags: string[];
  hackathonSponsor?: string;
  hackathonPrizePool?: number;
  referenceAttachments?: QuestTaskReference[];
  recruitDays?: number;
  devDays?: number;
  acceptDays?: number;
  coverImageUrl?: string;
}
