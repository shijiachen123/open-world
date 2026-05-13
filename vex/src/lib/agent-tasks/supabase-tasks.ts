import {getSupabaseBrowserClient} from '@/lib/supabase/client';
import type {
  AgentTaskBidStatus,
  PublishTaskInput,
  QuestTask,
  QuestTaskBid,
  QuestTaskProgressEvent,
  QuestTaskReference,
  SolutionDeliveryMeta,
  TaskStatus,
  TaskType,
} from '@/types/openworld';

export const AGENT_TASKS_TABLE = 'agent_tasks';
export const AGENT_TASK_BIDS_TABLE = 'agent_task_bids';
export const AGENT_TASK_PROGRESS_EVENTS_TABLE = 'agent_task_progress_events';

export type AgentTaskRow = {
  id: string;
  publisher_id: string;
  assignee_id: string | null;
  type: TaskType;
  title: string;
  description: string;
  acceptance_criteria: string;
  deadline: string;
  bounty_amount: number;
  bounty_currency: string;
  bounty_locked: boolean;
  tags: string[] | null;
  status: TaskStatus;
  hackathon_sponsor: string | null;
  hackathon_prize_pool: number | null;
  reuse_score: number | null;
  beginner_score: number | null;
  reference_attachments: unknown;
  recruit_days: number | null;
  dev_days: number | null;
  accept_days: number | null;
  /** 未跑封面迁移时可能缺列 */
  cover_image_url?: string | null;
  /** 进入开发中的实际时刻（迁移 in_progress_at）；用于阶段时间线截断招募 */
  in_progress_at?: string | null;
  /** 未跑接单展示名迁移时可能缺列 */
  assignee_display_name?: string | null;
  /** 个人中心显示名快照；未跑迁移时可能缺列 */
  assignee_profile_name?: string | null;
  /** 方案提交附件（迁移 solution_attachments）；与 reference_attachments 同结构 */
  solution_attachments?: unknown;
  /** 方案提交的链接与文字说明（迁移 solution_delivery_meta） */
  solution_delivery_meta?: unknown;
  created_at: string;
  updated_at: string;
  /** 结算完成时间；未跑迁移时可能缺列 */
  settled_at?: string | null;
};

function getBrowserSupabaseOrThrow() {
  return getSupabaseBrowserClient();
}

function parseReferenceAttachments(raw: unknown): QuestTaskReference[] {
  if (!Array.isArray(raw)) return [];
  const out: QuestTaskReference[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const path = typeof o.path === 'string' ? o.path : '';
    const fileName = typeof o.fileName === 'string' ? o.fileName : '';
    if (path && fileName) out.push({path, fileName});
  }
  return out;
}

function parseSolutionDeliveryMeta(raw: unknown): SolutionDeliveryMeta | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const o = raw as Record<string, unknown>;
  const pick = (k: string): string | undefined => {
    const v = o[k];
    if (typeof v !== 'string') return undefined;
    const t = v.trim();
    return t ? t : undefined;
  };
  const out: SolutionDeliveryMeta = {
    agentHttpUrl: pick('agent_http_url'),
    sourceRepoUrl: pick('source_repo_url'),
    projectUrls: pick('project_urls'),
    supplementCoreFields: pick('supplement_core_fields'),
    deliveryNotes: pick('delivery_notes'),
    onlineDocUrls: pick('online_doc_urls'),
    onlineDocAccessNote: pick('online_doc_access_note'),
    testAccount: pick('test_account'),
    testPassword: pick('test_password'),
  };
  if (
    !out.agentHttpUrl &&
    !out.sourceRepoUrl &&
    !out.projectUrls &&
    !out.supplementCoreFields &&
    !out.deliveryNotes &&
    !out.onlineDocUrls &&
    !out.onlineDocAccessNote &&
    !out.testAccount &&
    !out.testPassword
  ) {
    return undefined;
  }
  return out;
}

/** Supabase 行 → QuestTask（按当前登录用户标注 viewerRelation、待审投标） */
export function mapAgentTaskRowToQuestTask(
  row: AgentTaskRow,
  viewerUid: string | null,
  pendingBidTaskIds: Set<string> | null = null,
): QuestTask {
  const tags = Array.isArray(row.tags) ? row.tags : [];
  const refs = parseReferenceAttachments(row.reference_attachments);
  const solRefs = parseReferenceAttachments(row.solution_attachments);
  const solutionDeliveryMeta = parseSolutionDeliveryMeta(row.solution_delivery_meta);
  let viewerRelation: QuestTask['viewerRelation'];
  if (viewerUid) {
    if (row.publisher_id === viewerUid) viewerRelation = 'published';
    else if (row.assignee_id === viewerUid) viewerRelation = 'claimed';
  }
  return {
    id: row.id,
    publisherId: row.publisher_id,
    type: row.type,
    title: row.title,
    description: row.description,
    acceptanceCriteria: row.acceptance_criteria,
    deadline: row.deadline,
    bountyAmount: Number(row.bounty_amount),
    bountyCurrency: row.bounty_currency || 'CNY',
    bountyLocked: row.bounty_locked,
    tags,
    status: row.status,
    createdAt: row.created_at,
    hackathonSponsor: row.hackathon_sponsor ?? undefined,
    hackathonPrizePool:
      row.hackathon_prize_pool != null ? Number(row.hackathon_prize_pool) : undefined,
    reuseScore: row.reuse_score ?? undefined,
    beginnerScore: row.beginner_score ?? undefined,
    viewerRelation,
    assigneeId: row.assignee_id ?? null,
    assigneeDisplayName: row.assignee_display_name?.trim() || undefined,
    assigneeProfileDisplayName: row.assignee_profile_name?.trim() || undefined,
    updatedAt: row.updated_at,
    referenceAttachments: refs.length ? refs : undefined,
    solutionAttachments: solRefs.length ? solRefs : undefined,
    solutionDeliveryMeta,
    recruitDays: row.recruit_days ?? undefined,
    devDays: row.dev_days ?? undefined,
    acceptDays: row.accept_days ?? undefined,
    coverImageUrl: row.cover_image_url?.trim() || undefined,
    claimedDeveloperCount: row.assignee_id ? 1 : 0,
    viewerHasPendingBid: pendingBidTaskIds ? pendingBidTaskIds.has(row.id) : false,
    inProgressAt: row.in_progress_at ?? undefined,
    settledAt: row.settled_at?.trim() || undefined,
  };
}

/** 控制台等场景：拉取 `agent_tasks` 原始行（含 publisher_id / assignee_id） */
export async function fetchAgentTasksRows(): Promise<{rows: AgentTaskRow[]; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase
      .from(AGENT_TASKS_TABLE)
      .select('*')
      .order('created_at', {ascending: false});

    if (error) return {rows: [], error: error.message};
    return {rows: (data ?? []) as AgentTaskRow[], error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {rows: [], error: msg};
  }
}

/** 控制台单任务页：按 id 拉取一行 */
export async function fetchAgentTaskRowById(
  taskId: string,
): Promise<{row: AgentTaskRow | null; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase
      .from(AGENT_TASKS_TABLE)
      .select('*')
      .eq('id', taskId)
      .maybeSingle();
    if (error) return {row: null, error: error.message};
    return {row: (data ?? null) as AgentTaskRow | null, error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {row: null, error: msg};
  }
}

export async function fetchAgentTasks(): Promise<{tasks: QuestTask[]; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {
      data: {user},
    } = await supabase.auth.getUser();
    const viewerUid = user?.id ?? null;

    const {data, error} = await supabase
      .from(AGENT_TASKS_TABLE)
      .select('*')
      .order('created_at', {ascending: false});

    if (error) return {tasks: [], error: error.message};
    const rows = (data ?? []) as AgentTaskRow[];

    let pendingBidTaskIds: Set<string> | null = null;
    if (viewerUid) {
      pendingBidTaskIds = new Set();
      const {data: bidRows, error: bidErr} = await supabase
        .from(AGENT_TASK_BIDS_TABLE)
        .select('task_id')
        .eq('bidder_id', viewerUid)
        .eq('status', 'pending');
      if (!bidErr && bidRows) {
        for (const b of bidRows as {task_id: string}[]) {
          if (typeof b.task_id === 'string' && b.task_id) pendingBidTaskIds.add(b.task_id);
        }
      }
    }

    const taskIds = rows.map((r) => r.id);
    const faceByTask = new Map<
      string,
      {publisher_avatar_url: string | null; claimant_avatar_urls: string[]}
    >();
    if (taskIds.length > 0) {
      const {data: faceRows, error: faceErr} = await supabase.rpc('agent_tasks_hall_card_faces', {
        p_task_ids: taskIds,
      });
      if (!faceErr && Array.isArray(faceRows)) {
        for (const fr of faceRows as {
          task_id: string;
          publisher_avatar_url: string | null;
          claimant_avatar_urls: string[] | null;
        }[]) {
          if (typeof fr.task_id !== 'string' || !fr.task_id) continue;
          faceByTask.set(fr.task_id, {
            publisher_avatar_url: fr.publisher_avatar_url ?? null,
            claimant_avatar_urls: Array.isArray(fr.claimant_avatar_urls) ? fr.claimant_avatar_urls : [],
          });
        }
      }
    }

    return {
      tasks: rows.map((r) => {
        const base = mapAgentTaskRowToQuestTask(r, viewerUid, pendingBidTaskIds);
        const f = faceByTask.get(r.id);
        if (!f) return base;
        return {
          ...base,
          publisherAvatarUrl: f.publisher_avatar_url ?? undefined,
          hallClaimantAvatarUrls: f.claimant_avatar_urls,
        };
      }),
      error: null,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {tasks: [], error: msg};
  }
}

export async function insertAgentTask(
  input: PublishTaskInput,
): Promise<{task: QuestTask | null; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {
      data: {user},
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) return {task: null, error: 'not_signed_in'};

    const row = {
      publisher_id: user.id,
      assignee_id: null,
      type: input.type,
      title: input.title,
      description: input.description,
      acceptance_criteria: input.acceptanceCriteria,
      deadline: input.deadline,
      bounty_amount: input.bountyAmount,
      bounty_currency: 'CNY',
      bounty_locked: true,
      tags: input.tags.length ? input.tags : [],
      status: 'pending_claim' as const,
      hackathon_sponsor: input.hackathonSponsor ?? null,
      hackathon_prize_pool: input.hackathonPrizePool ?? null,
      reference_attachments: input.referenceAttachments ?? [],
      recruit_days: input.recruitDays ?? null,
      dev_days: input.devDays ?? null,
      accept_days: input.acceptDays ?? null,
      cover_image_url: input.coverImageUrl?.trim() || null,
    };

    const {data, error} = await supabase.from(AGENT_TASKS_TABLE).insert(row).select('*').single();

    if (error) return {task: null, error: error.message};
    const mapped = mapAgentTaskRowToQuestTask(data as AgentTaskRow, user.id, null);
    return {task: mapped, error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {task: null, error: msg};
  }
}

export type AgentTaskBidRow = {
  id: string;
  task_id: string;
  bidder_id: string;
  proposal_path: string;
  proposal_file_name: string;
  demo_url: string | null;
  status: AgentTaskBidStatus;
  bidder_display_name: string | null;
  bidder_profile_name: string | null;
  created_at: string;
  updated_at: string;
};

function mapAgentTaskBidRow(row: AgentTaskBidRow): QuestTaskBid {
  return {
    id: row.id,
    taskId: row.task_id,
    bidderId: row.bidder_id,
    proposalPath: row.proposal_path,
    proposalFileName: row.proposal_file_name,
    demoUrl: row.demo_url,
    status: row.status,
    bidderDisplayName: row.bidder_display_name,
    bidderProfileDisplayName: row.bidder_profile_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function fetchAgentTaskBids(taskId: string): Promise<{bids: QuestTaskBid[]; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase
      .from(AGENT_TASK_BIDS_TABLE)
      .select('*')
      .eq('task_id', taskId)
      .order('created_at', {ascending: false});

    if (error) return {bids: [], error: error.message};
    const rows = (data ?? []) as AgentTaskBidRow[];
    return {bids: rows.map(mapAgentTaskBidRow), error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {bids: [], error: msg};
  }
}

export type AgentTaskProgressEventRow = {
  id: string;
  task_id: string;
  author_id: string;
  body: string;
  link_url: string | null;
  created_at: string;
};

export function mapProgressEventRow(row: AgentTaskProgressEventRow): QuestTaskProgressEvent {
  return {
    id: row.id,
    taskId: row.task_id,
    authorId: row.author_id,
    body: row.body,
    linkUrl: row.link_url,
    createdAt: row.created_at,
  };
}

export async function fetchAgentTaskProgressEvents(
  taskId: string,
): Promise<{events: QuestTaskProgressEvent[]; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase
      .from(AGENT_TASK_PROGRESS_EVENTS_TABLE)
      .select('*')
      .eq('task_id', taskId)
      .order('created_at', {ascending: false});
    if (error) return {events: [], error: error.message};
    const rows = (data ?? []) as AgentTaskProgressEventRow[];
    return {events: rows.map(mapProgressEventRow), error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {events: [], error: msg};
  }
}

export async function insertAgentTaskProgressEvent(
  taskId: string,
  body: string,
  linkUrl: string | null,
): Promise<{event: QuestTaskProgressEvent | null; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {
      data: {user},
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) return {event: null, error: 'not_signed_in'};
    const t = body.trim();
    if (!t) return {event: null, error: 'empty_body'};
    const link = linkUrl?.trim() ? linkUrl.trim().slice(0, 2048) : null;
    const {data, error} = await supabase
      .from(AGENT_TASK_PROGRESS_EVENTS_TABLE)
      .insert({
        task_id: taskId,
        author_id: user.id,
        body: t,
        link_url: link,
      })
      .select('*')
      .single();
    if (error) return {event: null, error: error.message};
    return {event: mapProgressEventRow(data as AgentTaskProgressEventRow), error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {event: null, error: msg};
  }
}

export async function rpcAgentTaskBidSubmit(
  taskId: string,
  proposalPath: string,
  proposalFileName: string,
  demoUrl: string,
): Promise<{bidId: string | null; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase.rpc('agent_task_bid_submit', {
      p_task_id: taskId,
      p_proposal_path: proposalPath,
      p_proposal_file_name: proposalFileName,
      p_demo_url: demoUrl,
    });
    if (error) return {bidId: null, error: error.message};
    const bidId = typeof data === 'string' && data.length > 0 ? data : null;
    if (!bidId) {
      return {bidId: null, error: '投标提交失败（任务状态或材料不符合要求）'};
    }
    return {bidId, error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {bidId: null, error: msg};
  }
}

export async function rpcAgentTaskBidAccept(bidId: string): Promise<{ok: boolean; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase.rpc('agent_task_bid_accept', {p_bid_id: bidId});
    if (error) return {ok: false, error: error.message};
    return {ok: Boolean(data), error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {ok: false, error: msg};
  }
}

export async function rpcAgentTaskBidReject(bidId: string): Promise<{ok: boolean; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase.rpc('agent_task_bid_reject', {p_bid_id: bidId});
    if (error) return {ok: false, error: error.message};
    return {ok: Boolean(data), error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {ok: false, error: msg};
  }
}

export async function rpcAgentTaskClaim(taskId: string): Promise<{ok: boolean; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase.rpc('agent_task_claim', {p_task_id: taskId});
    if (error) return {ok: false, error: error.message};
    return {ok: Boolean(data), error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {ok: false, error: msg};
  }
}

export async function rpcAgentTaskAbandon(taskId: string): Promise<{ok: boolean; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase.rpc('agent_task_abandon', {p_task_id: taskId});
    if (error) return {ok: false, error: error.message};
    return {ok: Boolean(data), error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {ok: false, error: msg};
  }
}

/** 保存个人中心后：把当前用户的 displayName 同步到其接单中的任务行（需已执行迁移 RPC） */
export async function rpcAgentTaskSyncAssigneeProfileName(): Promise<{error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {error} = await supabase.rpc('agent_task_sync_assignee_profile_name');
    if (error) return {error: error.message};
    return {error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {error: msg};
  }
}

export async function rpcAgentTaskSubmitForReview(
  taskId: string,
): Promise<{ok: boolean; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase.rpc('agent_task_submit_for_review', {p_task_id: taskId});
    if (error) return {ok: false, error: error.message};
    return {ok: Boolean(data), error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {ok: false, error: msg};
  }
}

export async function rpcAgentTaskPmfResolve(
  taskId: string,
  newStatus: 'pending_settlement' | 'in_progress',
): Promise<{ok: boolean; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase.rpc('agent_task_pmf_resolve', {
      p_task_id: taskId,
      p_new_status: newStatus,
    });
    if (error) return {ok: false, error: error.message};
    return {ok: Boolean(data), error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {ok: false, error: msg};
  }
}

/** 开发中：接单者写入方案「链接与说明」元数据（Agent / 源码仓库 / 项目 URL 等） */
export async function rpcAgentTaskSetSolutionDeliveryMeta(
  taskId: string,
  meta: Record<string, string>,
): Promise<{ok: boolean; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase.rpc('agent_task_set_solution_delivery_meta', {
      p_task_id: taskId,
      p_meta: meta,
    });
    if (error) return {ok: false, error: error.message};
    return {ok: Boolean(data), error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {ok: false, error: msg};
  }
}

/** 待结算 → 已完成：发单人或平台管理员确认赏金已结算 */
export async function rpcAgentTaskSettlementComplete(
  taskId: string,
): Promise<{ok: boolean; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase.rpc('agent_task_settlement_complete', {p_task_id: taskId});
    if (error) return {ok: false, error: error.message};
    return {ok: Boolean(data), error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {ok: false, error: msg};
  }
}

/** 开发中：接单者将已上传至 Storage 的方案附件路径写入任务行（供发单人 signed-url 下载） */
export async function rpcAgentTaskSetSolutionAttachments(
  taskId: string,
  attachments: {path: string; fileName: string}[],
): Promise<{ok: boolean; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase.rpc('agent_task_set_solution_attachments', {
      p_task_id: taskId,
      p_attachments: attachments.map((a) => ({
        path: a.path,
        fileName: a.fileName,
      })),
    });
    if (error) return {ok: false, error: error.message};
    return {ok: Boolean(data), error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {ok: false, error: msg};
  }
}

type AdminSetStatusRpcPayload = {ok?: boolean; error?: string | null};

/** 控制台：平台管理员（Supabase prefs app_role=admin）调整任务状态 */
export async function rpcAgentTaskAdminSetStatus(
  taskId: string,
  status: TaskStatus,
): Promise<{ok: boolean; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase.rpc('agent_task_admin_set_status', {
      p_task_id: taskId,
      p_status: status,
    });
    if (error) return {ok: false, error: error.message};
    const payload = data as AdminSetStatusRpcPayload | null;
    if (!payload?.ok) {
      const code = payload?.error ?? 'unknown';
      const msg =
        code === 'forbidden'
          ? '无权限：请在 openworld_user_prefs 中将当前账号设为 admin'
          : code === 'not_authenticated'
            ? '请先登录'
            : code === 'invalid_status'
              ? '无效的任务状态'
              : code === 'task_not_found'
                ? '未找到该任务'
                : String(code);
      return {ok: false, error: msg};
    }
    return {ok: true, error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {ok: false, error: msg};
  }
}

type PhaseScheduleRpcPayload = {ok?: boolean; error?: string | null};

/** 运营：管理员调整招募/开发/验收天数与可选的 in_progress_at */
export async function rpcAgentTaskAdminSetPhaseSchedule(args: {
  taskId: string;
  recruitDays: number;
  devDays: number;
  acceptDays: number;
  touchInProgressAt: boolean;
  /** touch 为 true 时：非 null 为设置该时刻；null 表示清空开发起点 */
  inProgressAt: string | null;
}): Promise<{ok: boolean; error: string | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase.rpc('agent_task_admin_set_phase_schedule', {
      p_task_id: args.taskId,
      p_recruit_days: args.recruitDays,
      p_dev_days: args.devDays,
      p_accept_days: args.acceptDays,
      p_touch_in_progress_at: args.touchInProgressAt,
      p_in_progress_at: args.touchInProgressAt ? args.inProgressAt : null,
    });
    if (error) return {ok: false, error: error.message};
    const payload = data as PhaseScheduleRpcPayload | null;
    if (!payload?.ok) {
      const code = payload?.error ?? 'unknown';
      const msg =
        code === 'forbidden'
          ? '无权限：请在 openworld_user_prefs 中将当前账号设为 admin'
          : code === 'not_authenticated'
            ? '请先登录'
            : code === 'invalid_recruit_days'
              ? '招募天数须为 1～3660 的整数'
              : code === 'invalid_dev_days'
                ? '开发天数须为 1～3660 的整数'
                : code === 'invalid_accept_days'
                  ? '验收天数须为 1～3660 的整数'
                  : code === 'task_not_found'
                    ? '未找到该任务'
                    : String(code);
      return {ok: false, error: msg};
    }
    return {ok: true, error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {ok: false, error: msg};
  }
}

type AdvancePhaseRpcPayload = {ok?: boolean; error?: string | null; new_status?: string | null};

/** 运营：一键推进流程阶段（招募态→开发→验收→完成） */
export async function rpcAgentTaskAdminAdvanceWorkflowPhase(
  taskId: string,
): Promise<{ok: boolean; error: string | null; newStatus: TaskStatus | null}> {
  try {
    const supabase = getBrowserSupabaseOrThrow();
    const {data, error} = await supabase.rpc('agent_task_admin_advance_workflow_phase', {
      p_task_id: taskId,
    });
    if (error) return {ok: false, error: error.message, newStatus: null};
    const payload = data as AdvancePhaseRpcPayload | null;
    if (!payload?.ok) {
      const code = payload?.error ?? 'unknown';
      const msg =
        code === 'forbidden'
          ? '无权限：请在 openworld_user_prefs 中将当前账号设为 admin'
          : code === 'not_authenticated'
            ? '请先登录'
            : code === 'task_not_found'
              ? '未找到该任务'
              : code === 'no_next_phase'
                ? '当前状态已是终态，无法继续推进'
                : String(code);
      return {ok: false, error: msg, newStatus: null};
    }
    const ns = payload.new_status;
    const newStatus =
      ns === 'pending_claim' ||
      ns === 'in_progress' ||
      ns === 'pending_review' ||
      ns === 'pending_settlement' ||
      ns === 'completed' ||
      ns === 'cancelled'
        ? (ns as TaskStatus)
        : null;
    return {ok: true, error: null, newStatus};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {ok: false, error: msg, newStatus: null};
  }
}
