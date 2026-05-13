import type {
  AgentTaskBidStatus,
  DistributionStatus,
  PMFResult,
  TaskStatus,
  TaskType,
  UserRole,
} from '../types/openworld';

export const AGENT_TASK_BID_STATUS_LABEL: Record<AgentTaskBidStatus, string> = {
  pending: '待审核',
  accepted: '已中标',
  rejected: '已拒绝',
};

/** 任务详情表「投标 / 任务状态」列：待审黄、通过绿、拒绝红 */
export const AGENT_TASK_BID_STATUS_CELL_CLASS: Record<AgentTaskBidStatus, string> = {
  pending: 'font-medium text-amber-600 dark:text-amber-400',
  accepted: 'font-medium text-emerald-600 dark:text-emerald-400',
  rejected: 'font-medium text-destructive',
};

/** 接单行展示任务状态时的同色阶（完成绿、取消红、其余进行中黄） */
export function taskStatusFlowCellClass(status: TaskStatus): string {
  if (status === 'completed') return 'font-medium text-emerald-600 dark:text-emerald-400';
  if (status === 'cancelled') return 'font-medium text-destructive';
  return 'font-medium text-amber-600 dark:text-amber-400';
}

export const TASK_TYPE_LABEL: Record<TaskType, string> = {
  b2b_plugin: 'B 端商业插件',
  c2c_agent: 'C 端 Agent 定制',
  hackathon: '命题黑客松',
};

export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  pending_claim: '待领取',
  in_progress: '开发中',
  pending_review: '待验收',
  pending_settlement: '待结算',
  completed: '已完成',
  cancelled: '已取消',
};

export const ROLE_LABEL: Record<UserRole, string> = {
  requester: '需求方',
  developer: '开发者',
  admin: '平台管理员',
  validator: '验证节点',
};

export const PMF_RESULT_LABEL: Record<PMFResult, string> = {
  passed: '通过',
  pending_improvement: '待优化',
  failed: '未通过',
};

export const DISTRIBUTION_LABEL: Record<DistributionStatus, string> = {
  none: '未进入流转',
  candidate_library: 'DeWorld 备选库',
  recommended: '已推荐至生态板块',
};
