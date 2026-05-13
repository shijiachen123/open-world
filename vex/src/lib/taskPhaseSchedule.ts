import type {QuestTask} from '@/types/openworld';

/** 从正文解析「【阶段周期】招募 x 天 · 开发 y 天 · 验收 z 天」 */
const PHASE_LINE_RE =
  /【阶段周期】招募\s*(\d+)\s*天\s*[·•]\s*开发\s*(\d+)\s*天\s*[·•]\s*验收\s*(\d+)\s*天(?:（[^）]*）)?/;

export type PhaseSchedule = {
  recruitDays: number;
  devDays: number;
  acceptDays: number;
};

export function resolveTaskPhaseSchedule(
  task: Pick<QuestTask, 'description' | 'recruitDays' | 'devDays' | 'acceptDays'>,
): PhaseSchedule | null {
  const r = task.recruitDays;
  const d = task.devDays;
  const a = task.acceptDays;
  if (
    typeof r === 'number' &&
    r > 0 &&
    typeof d === 'number' &&
    d > 0 &&
    typeof a === 'number' &&
    a > 0
  ) {
    return {recruitDays: r, devDays: d, acceptDays: a};
  }
  const m = task.description.match(PHASE_LINE_RE);
  if (!m) return null;
  return {
    recruitDays: Number(m[1]),
    devDays: Number(m[2]),
    acceptDays: Number(m[3]),
  };
}

export function formatTaskDeadlineCn(deadline: string): string {
  const [y, m, d] = deadline.split('-').map(Number);
  if (!y || !m || !d) return deadline;
  return `${y}年${m}月${d}日`;
}

function addUtcDays(base: Date, days: number): Date {
  const x = new Date(base.getTime());
  x.setUTCDate(x.getUTCDate() + days);
  return x;
}

function formatCnFromUtcDate(d: Date): string {
  return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`;
}

const MS_PER_DAY = 86_400_000;

/** 计划招募期是否已结束（与 `created_at + recruit_days` 及前端 `phaseMilestoneRows` 对齐） */
export function isRecruitPlannedPeriodEnded(createdAtIso: string, schedule: PhaseSchedule): boolean {
  const start = new Date(createdAtIso);
  if (Number.isNaN(start.getTime())) return true;
  return Date.now() >= addUtcDays(start, schedule.recruitDays).getTime();
}

/**
 * 距离计划招募结束还剩多少毫秒（已结束或无法解析则为 0）。
 * 与 `isRecruitPlannedPeriodEnded` 使用同一 UTC 日历日推算。
 */
export function getMsRemainingUntilRecruitPlannedEnd(
  createdAtIso: string,
  schedule: PhaseSchedule,
): number {
  const start = new Date(createdAtIso);
  if (Number.isNaN(start.getTime())) return 0;
  const endMs = addUtcDays(start, schedule.recruitDays).getTime();
  return Math.max(0, endMs - Date.now());
}

/**
 * 招募尚未结束，且距计划招募结束仍超过 `earlyGapDays` 天：
 * 发单人点击「同意」时应先经二次确认（避免过早锁标）。
 */
export function shouldConfirmEarlyBidAccept(
  createdAtIso: string,
  schedule: PhaseSchedule,
  earlyGapDays: number = 2,
): boolean {
  if (isRecruitPlannedPeriodEnded(createdAtIso, schedule)) return false;
  return getMsRemainingUntilRecruitPlannedEnd(createdAtIso, schedule) > earlyGapDays * MS_PER_DAY;
}

/** 计划招募截止日（UTC 日历日，中文展示） */
export function formatRecruitPlannedEndCn(createdAtIso: string, schedule: PhaseSchedule): string {
  const start = new Date(createdAtIso);
  if (Number.isNaN(start.getTime())) return '';
  return formatCnFromUtcDate(addUtcDays(start, schedule.recruitDays));
}

/** 按任务创建时间起算各阶段；若提前进入开发（`inProgressAt` 早于「创建 + 招募天」），招募截止取实际进入开发时刻，开发/验收从该点顺延。 */
export function phaseMilestoneRows(
  createdAtIso: string,
  schedule: PhaseSchedule,
  inProgressAtIso?: string | null,
): {phase: string; days: number; phaseEndCn: string}[] {
  const start = new Date(createdAtIso);
  if (Number.isNaN(start.getTime())) return [];

  const recruitPlannedEnd = addUtcDays(start, schedule.recruitDays);

  let recruitEnd = recruitPlannedEnd;
  let recruitDaysShown = schedule.recruitDays;

  if (inProgressAtIso) {
    const ip = new Date(inProgressAtIso);
    if (!Number.isNaN(ip.getTime()) && ip.getTime() < recruitPlannedEnd.getTime()) {
      recruitEnd = ip;
      const diffMs = Math.max(0, ip.getTime() - start.getTime());
      recruitDaysShown = Math.max(1, Math.ceil(diffMs / 86_400_000));
    }
  }

  const rows: {phase: string; days: number; phaseEndCn: string}[] = [];

  rows.push({
    phase: '招募',
    days: recruitDaysShown,
    phaseEndCn: formatCnFromUtcDate(recruitEnd),
  });

  let cursor = recruitEnd;
  cursor = addUtcDays(cursor, schedule.devDays);
  rows.push({
    phase: '开发',
    days: schedule.devDays,
    phaseEndCn: formatCnFromUtcDate(cursor),
  });

  cursor = addUtcDays(cursor, schedule.acceptDays);
  rows.push({
    phase: '验收',
    days: schedule.acceptDays,
    phaseEndCn: formatCnFromUtcDate(cursor),
  });

  return rows;
}
