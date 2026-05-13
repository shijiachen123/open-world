'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {RealtimePostgresChangesPayload} from '@supabase/realtime-js';
import type {AuthChangeEvent, Session} from '@supabase/supabase-js';
import {
  fetchAgentTasks,
  insertAgentTask,
  rpcAgentTaskAbandon,
  rpcAgentTaskBidAccept,
  rpcAgentTaskBidReject,
  rpcAgentTaskBidSubmit,
  rpcAgentTaskClaim,
  rpcAgentTaskPmfResolve,
  rpcAgentTaskSetSolutionAttachments,
  rpcAgentTaskSetSolutionDeliveryMeta,
  rpcAgentTaskSettlementComplete,
  rpcAgentTaskSubmitForReview,
  rpcAgentTaskSyncAssigneeProfileName,
} from '@/lib/agent-tasks/supabase-tasks';
import {
  fetchMyOpenworldNotifications,
  markOpenworldNotificationRead,
  OPENWORLD_USER_NOTIFICATIONS_TABLE,
  parseServerNotificationAppMessageId,
  serverNotificationToAppMessage,
  type OpenworldUserNotificationRow,
} from '@/lib/openworld-notifications/supabase-client';
import {
  fetchOpenworldUserPrefsRow,
  upsertMyOpenworldUserPrefs,
} from '@/lib/openworld-user-prefs/supabase-client';
import {getSupabaseBrowserClient} from '@/lib/supabase/client';
import {coerceSolutionSubmissionsFromStorage} from '@/lib/coerce-solution-submissions';
import {createNewUserDeveloperProfile, normalizeDeveloperProfile} from '../data/defaultProfile';
import {SEED_MESSAGES} from '../data/seedMessages';
import {SEED_SUBMISSIONS} from '../data/seedSubmissions';
import type {
  AppMessage,
  DeveloperProfile,
  PMFResult,
  PublishTaskInput,
  QuestTask,
  SolutionSubmission,
  UserRole,
} from '../types/openworld';

const K = {
  submissions: 'openworld_submissions_v1',
  profile: 'openworld_profile_v1',
  role: 'openworld_role_v1',
  messages: 'openworld_messages_v1',
} as const;

/** 历史版本曾把任务存 localStorage，退出时一并清掉 */
const LEGACY_TASKS_LS_KEY = 'openworld_tasks_v1';

/** 清除 OpenWorld 本地缓存（任务已迁 Supabase，仅清消息 / 档案等） */
export function clearOpenWorldStorage() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(LEGACY_TASKS_LS_KEY);
  (Object.values(K) as string[]).forEach((key) => {
    localStorage.removeItem(key);
  });
}

function loadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, value: unknown) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(value));
}

function newId(prefix: string) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function dispatchOpenWorldToast(title: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('openworld:toast', {detail: {title}}));
}

type Ctx = {
  role: UserRole;
  setRole: (r: UserRole) => void;
  tasks: QuestTask[];
  tasksLoading: boolean;
  submissions: SolutionSubmission[];
  profile: DeveloperProfile;
  messages: AppMessage[];
  publishTask: (input: PublishTaskInput) => Promise<boolean>;
  claimTask: (taskId: string) => Promise<boolean>;
  /** 提交投标（上传路径须已在 agent-task-references 桶） */
  submitAgentTaskBid: (
    taskId: string,
    payload: {proposalPath: string; proposalFileName: string; demoUrl: string},
  ) => Promise<{bidId: string | null; error: string | null}>;
  acceptAgentTaskBid: (bidId: string) => Promise<{ok: boolean; error: string | null}>;
  rejectAgentTaskBid: (bidId: string) => Promise<{ok: boolean; error: string | null}>;
  refreshTasks: () => Promise<void>;
  /** 当前 Supabase Auth uid；未登录为 null */
  sessionUid: string | null;
  /** Auth 初次解析完成前为 false，避免把「尚未解析」误判为未登录 */
  authReady: boolean;
  abandonTask: (taskId: string) => Promise<boolean>;
  submitSolution: (
    taskId: string,
    payload: Omit<
      SolutionSubmission,
      | 'id'
      | 'taskId'
      | 'taskTitle'
      | 'submittedAt'
      | 'pmfResult'
      | 'reusabilityScore'
      | 'pmfScore'
      | 'feasibilityScore'
      | 'stabilityScore'
      | 'report'
      | 'distributionStatus'
    >,
  ) => Promise<boolean>;
  /** 接单者：不经过本地方案草稿，直接将任务标为待验收（与 RPC 一致） */
  submitTaskForReviewQuick: (taskId: string) => Promise<boolean>;
  /** 发单人：待验收时通过（进入待结算）或退回开发（走 agent_task_pmf_resolve） */
  requesterResolveTaskReview: (
    taskId: string,
    outcome: 'pending_settlement' | 'in_progress',
  ) => Promise<boolean>;
  /** 发单人：待结算确认赏金已打款后结案（agent_task_settlement_complete） */
  requesterCompleteSettlement: (taskId: string) => Promise<boolean>;
  updatePMF: (
    submissionId: string,
    patch: {
      pmfResult: PMFResult;
      reusabilityScore: number;
      pmfScore: number;
      feasibilityScore: number;
      stabilityScore: number;
      report: string;
    },
  ) => Promise<void>;
  saveProfile: (p: DeveloperProfile) => void;
  markMessageRead: (id: string) => void;
  unreadCount: number;
  canPublish: boolean;
  canClaim: boolean;
  canEvaluatePMF: boolean;
};

const OpenWorldContext = createContext<Ctx | null>(null);

export function OpenWorldProvider({children}: {children: ReactNode}) {
  /**
   * 首屏 state 必须与 SSR 一致（不读 localStorage），否则会出现 hydration mismatch。
   * 浏览器端在 mount 后再从 localStorage 恢复（不含任务列表；任务来自 Supabase）。
   */
  const [role, setRoleState] = useState<UserRole>('developer');
  const [tasks, setTasks] = useState<QuestTask[]>([]);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [submissions, setSubmissions] = useState<SolutionSubmission[]>(() => [...SEED_SUBMISSIONS]);
  const [profile, setProfile] = useState<DeveloperProfile>(() => normalizeDeveloperProfile({}));
  const [localMessages, setLocalMessages] = useState<AppMessage[]>(() => [...SEED_MESSAGES]);
  const [serverInbox, setServerInbox] = useState<AppMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);
  /** Supabase Auth 会话解析完成前勿用 sessionUid 推断「已登出」 */
  const [authReady, setAuthReady] = useState(false);
  const [sessionUid, setSessionUid] = useState<string | null>(null);
  /** 已从云端拉取/初始化偏好后再写入，避免覆盖正确数据 */
  const [cloudPrefsReady, setCloudPrefsReady] = useState(false);

  const refreshTasks = useCallback(async () => {
    setTasksLoading(true);
    try {
      const {tasks: next, error} = await fetchAgentTasks();
      if (error) {
        dispatchOpenWorldToast(`任务列表加载失败：${error}`);
        setTasks([]);
        return;
      }
      setTasks(next);
    } finally {
      setTasksLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshTasks();
    try {
      const supabase = getSupabaseBrowserClient();
      const {
        data: {subscription},
      } = supabase.auth.onAuthStateChange(() => {
        void refreshTasks();
      });
      return () => subscription.unsubscribe();
    } catch {
      return undefined;
    }
  }, [refreshTasks]);

  useEffect(() => {
    try {
      const supabase = getSupabaseBrowserClient();
      void supabase.auth.getSession().then(({data: {session}}: {data: {session: Session | null}}) => {
        setSessionUid(session?.user?.id ?? null);
        setAuthReady(true);
      });
      const {
        data: {subscription},
      } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
        setSessionUid(session?.user?.id ?? null);
      });
      return () => subscription.unsubscribe();
    } catch {
      setAuthReady(true);
      return undefined;
    }
  }, []);

  useEffect(() => {
    setRoleState(loadJson(K.role, 'developer' as UserRole));
    const s = loadJson<unknown>(K.submissions, null);
    const coerced = coerceSolutionSubmissionsFromStorage(s);
    if (coerced.length) setSubmissions(coerced);
    setProfile(normalizeDeveloperProfile(loadJson<unknown>(K.profile, {})));
    const m = loadJson<AppMessage[] | null>(K.messages, null);
    if (m && m.length) setLocalMessages(m);
    setHydrated(true);
  }, []);

  /** 登出后恢复本地演示身份（未登录仍用 localStorage） */
  useEffect(() => {
    if (!hydrated || !authReady) return;
    if (sessionUid) return;
    setRoleState(loadJson(K.role, 'developer' as UserRole));
    setProfile(normalizeDeveloperProfile(loadJson<unknown>(K.profile, {})));
  }, [hydrated, authReady, sessionUid]);

  /** 已登录：云端站内通知 + Realtime 增量 */
  useEffect(() => {
    if (!hydrated || !authReady || !sessionUid) {
      setServerInbox([]);
      return;
    }

    let cancelled = false;
    const supabase = getSupabaseBrowserClient();
    const filter = `user_id=eq.${sessionUid}`;

    void fetchMyOpenworldNotifications().then(({rows, error}) => {
      if (cancelled) return;
      if (error) {
        if (error !== 'not_signed_in') {
          dispatchOpenWorldToast(`通知加载失败：${error}`);
        }
        return;
      }
      setServerInbox(rows.map(serverNotificationToAppMessage));
    });

    const channel = supabase
      .channel(`openworld-inbox:${sessionUid}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: OPENWORLD_USER_NOTIFICATIONS_TABLE,
          filter,
        },
        (payload: RealtimePostgresChangesPayload<OpenworldUserNotificationRow>) => {
          const row = payload.new as OpenworldUserNotificationRow;
          const msg = serverNotificationToAppMessage(row);
          setServerInbox((prev) => {
            if (prev.some((p) => p.id === msg.id)) return prev;
            return [msg, ...prev];
          });
          dispatchOpenWorldToast(msg.title);
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: OPENWORLD_USER_NOTIFICATIONS_TABLE,
          filter,
        },
        (payload: RealtimePostgresChangesPayload<OpenworldUserNotificationRow>) => {
          const row = payload.new as OpenworldUserNotificationRow;
          const msg = serverNotificationToAppMessage(row);
          setServerInbox((prev) => {
            const i = prev.findIndex((p) => p.id === msg.id);
            if (i === -1) return [msg, ...prev];
            const next = [...prev];
            next[i] = msg;
            return next;
          });
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [hydrated, authReady, sessionUid]);

  /** 已登录：从 Supabase 加载或首次 upsert（合并当前浏览器里的演示偏好） */
  useEffect(() => {
    if (!hydrated || !authReady) return;
    if (!sessionUid) {
      setCloudPrefsReady(false);
      return;
    }

    let cancelled = false;
    setCloudPrefsReady(false);

    void (async () => {
      try {
        const {row, error} = await fetchOpenworldUserPrefsRow(sessionUid);
        if (cancelled) return;
        if (error) {
          dispatchOpenWorldToast(`用户偏好加载失败：${error}`);
          setCloudPrefsReady(true);
          return;
        }
        if (!row) {
          const supabase = getSupabaseBrowserClient();
          const {data: ures} = await supabase.auth.getUser();
          const meta = ures.user?.user_metadata?.openworld_app_role;
          const fromMeta = meta === 'requester' || meta === 'developer' ? meta : null;
          const fromLs = loadJson(K.role, 'developer' as UserRole);
          const fromLsOk = fromLs === 'requester' || fromLs === 'developer' ? fromLs : null;
          const r: UserRole = (fromMeta ?? fromLsOk ?? 'developer') as UserRole;
          const p = createNewUserDeveloperProfile();
          const {error: upErr} = await upsertMyOpenworldUserPrefs({
            app_role: r,
            developer_profile: p,
          });
          if (cancelled) return;
          if (upErr && upErr !== 'not_signed_in') {
            dispatchOpenWorldToast(`初始化云端偏好失败：${upErr}`);
          } else if (!upErr) {
            setRoleState(r);
            setProfile(p);
          }
        } else {
          setRoleState(row.app_role);
          setProfile(normalizeDeveloperProfile(row.developer_profile));
        }
      } catch (e) {
        if (!cancelled) {
          dispatchOpenWorldToast(
            `用户偏好不可用：${e instanceof Error ? e.message : String(e)}`,
          );
        }
      } finally {
        if (!cancelled) setCloudPrefsReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [hydrated, authReady, sessionUid]);

  /** 已登录：档案 / 角色写入云端（防抖） */
  useEffect(() => {
    if (!hydrated || !authReady || !sessionUid || !cloudPrefsReady) return;
    const t = window.setTimeout(() => {
      void upsertMyOpenworldUserPrefs({app_role: role, developer_profile: profile}).then(
        async ({error}) => {
          if (error && error !== 'not_signed_in') {
            dispatchOpenWorldToast(`偏好同步失败：${error}`);
            return;
          }
          if (error) return;
          await rpcAgentTaskSyncAssigneeProfileName();
          void refreshTasks();
        },
      );
    }, 450);
    return () => window.clearTimeout(t);
  }, [hydrated, authReady, sessionUid, cloudPrefsReady, role, profile, refreshTasks]);

  useEffect(() => {
    if (!hydrated) return;
    saveJson(K.submissions, submissions);
  }, [hydrated, submissions]);
  /** 未登录：档案与角色仍落本地 */
  useEffect(() => {
    if (!hydrated || sessionUid) return;
    saveJson(K.profile, profile);
  }, [hydrated, sessionUid, profile]);
  useEffect(() => {
    if (!hydrated || sessionUid) return;
    saveJson(K.role, role);
  }, [hydrated, sessionUid, role]);
  useEffect(() => {
    if (!hydrated) return;
    saveJson(K.messages, localMessages);
  }, [hydrated, localMessages]);

  const pushMessage = useCallback((partial: Omit<AppMessage, 'id' | 'read'>) => {
    const msg: AppMessage = {
      ...partial,
      id: newId('m'),
      read: false,
    };
    setLocalMessages((prev) => [msg, ...prev]);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('openworld:toast', {detail: {title: msg.title}}),
      );
    }
  }, []);

  const setRole = useCallback(
    (r: UserRole) => {
      if (
        sessionUid &&
        cloudPrefsReady &&
        (role === 'requester' || role === 'developer') &&
        (r === 'requester' || r === 'developer') &&
        r !== role
      ) {
        dispatchOpenWorldToast('该账号已绑定身份，无法在需求方与开发者之间切换');
        return;
      }
      setRoleState(r);
    },
    [sessionUid, cloudPrefsReady, role],
  );

  const publishTask = useCallback(
    async (input: PublishTaskInput): Promise<boolean> => {
      const {task, error} = await insertAgentTask(input);
      if (error || !task) {
        dispatchOpenWorldToast(
          error === 'not_signed_in' ? '请先登录后再发布任务' : (error ?? '发布失败'),
        );
        return false;
      }
      await refreshTasks();
      pushMessage({
        title: '任务已发布并锁定赏金',
        body: `「${input.title}」已进入任务大厅，赏金已由平台托管锁定。`,
        createdAt: new Date().toISOString(),
        category: 'task',
        taskId: task.id,
      });
      return true;
    },
    [pushMessage, refreshTasks],
  );

  const claimTask = useCallback(
    async (taskId: string): Promise<boolean> => {
      const title = tasks.find((t) => t.id === taskId)?.title ?? '';
      const {ok, error} = await rpcAgentTaskClaim(taskId);
      if (!ok) {
        dispatchOpenWorldToast(error ?? '领取失败（请登录，且不能领取自己发布的任务）');
        return false;
      }
      await refreshTasks();
      pushMessage({
        title: '已领取任务',
        body: `您已开始「${title}」，请在开发者中心提交方案与仓库链接。`,
        createdAt: new Date().toISOString(),
        category: 'task',
        taskId,
      });
      return true;
    },
    [pushMessage, refreshTasks, tasks],
  );

  const submitAgentTaskBid = useCallback(
    async (
      taskId: string,
      payload: {proposalPath: string; proposalFileName: string; demoUrl: string},
    ) => {
      const res = await rpcAgentTaskBidSubmit(
        taskId,
        payload.proposalPath,
        payload.proposalFileName,
        payload.demoUrl,
      );
      if (res.bidId) await refreshTasks();
      return res;
    },
    [refreshTasks],
  );

  const acceptAgentTaskBid = useCallback(async (bidId: string) => {
    const out = await rpcAgentTaskBidAccept(bidId);
    if (out.ok) await refreshTasks();
    return out;
  }, [refreshTasks]);

  const rejectAgentTaskBid = useCallback(async (bidId: string) => {
    const out = await rpcAgentTaskBidReject(bidId);
    if (out.ok) await refreshTasks();
    return out;
  }, [refreshTasks]);

  const abandonTask = useCallback(
    async (taskId: string): Promise<boolean> => {
      const {ok, error} = await rpcAgentTaskAbandon(taskId);
      if (!ok) {
        dispatchOpenWorldToast(error ?? '放弃任务失败');
        return false;
      }
      await refreshTasks();
      pushMessage({
        title: '已放弃任务',
        body: '任务已回到任务大厅供其他开发者领取。',
        createdAt: new Date().toISOString(),
        category: 'task',
        taskId,
      });
      return true;
    },
    [pushMessage, refreshTasks],
  );

  const submitSolution = useCallback(
    async (
      taskId: string,
      payload: Omit<
        SolutionSubmission,
        | 'id'
        | 'taskId'
        | 'taskTitle'
        | 'submittedAt'
        | 'pmfResult'
        | 'reusabilityScore'
        | 'pmfScore'
        | 'feasibilityScore'
        | 'stabilityScore'
        | 'report'
        | 'distributionStatus'
      >,
    ): Promise<boolean> => {
      const task = tasks.find((t) => t.id === taskId);
      if (!task || task.status !== 'in_progress') return false;
      if (task.viewerRelation !== 'claimed' && role !== 'admin') return false;
      if (
        tasks.some(
          (x) =>
            x.id === taskId && (x.status === 'pending_review' || x.status === 'pending_settlement'),
        )
      )
        return false;
      if (submissions.some((s) => s.taskId === taskId && s.pmfResult === null)) return false;

      const deliveryMeta: Record<string, string> = {
        agent_http_url: payload.agentHttpUrl.trim(),
        source_repo_url: payload.sourceRepoUrl.trim(),
        project_urls: payload.projectUrls.trim(),
        supplement_core_fields: payload.supplementCoreFields.trim(),
        delivery_notes: payload.deliveryNotes.trim(),
        online_doc_urls: payload.onlineDocUrls.trim(),
        online_doc_access_note: payload.onlineDocAccessNote.trim(),
        test_account: payload.testAccount.trim(),
        test_password: payload.testPassword.trim(),
      };

      const {ok: metaOk, error: metaErr} = await rpcAgentTaskSetSolutionDeliveryMeta(taskId, deliveryMeta);
      if (!metaOk) {
        dispatchOpenWorldToast(metaErr ?? '方案链接与说明保存失败');
        return false;
      }

      const {ok: setOk, error: setErr} = await rpcAgentTaskSetSolutionAttachments(
        taskId,
        payload.attachmentFiles ?? [],
      );
      if (!setOk) {
        dispatchOpenWorldToast(setErr ?? '方案附件同步失败');
        return false;
      }

      const {ok, error} = await rpcAgentTaskSubmitForReview(taskId);
      if (!ok) {
        dispatchOpenWorldToast(error ?? '提交验收失败');
        return false;
      }

      const sub: SolutionSubmission = {
        id: newId('s'),
        taskId,
        taskTitle: task.title,
        submittedAt: new Date().toISOString(),
        pmfResult: null,
        reusabilityScore: null,
        pmfScore: null,
        feasibilityScore: null,
        stabilityScore: null,
        report: '',
        distributionStatus: 'none',
        ...payload,
      };
      setSubmissions((prev) => [sub, ...prev]);
      await refreshTasks();
      pushMessage({
        title: '方案已提交，进入 PMF 评估',
        body: `「${task.title}」已进入验证队列，请等待评估报告。`,
        createdAt: new Date().toISOString(),
        category: 'pmf',
        taskId,
      });
      return true;
    },
    [pushMessage, submissions, tasks, refreshTasks, role],
  );

  const submitTaskForReviewQuick = useCallback(
    async (taskId: string): Promise<boolean> => {
      const t = tasks.find((x) => x.id === taskId);
      if (!t || t.status !== 'in_progress') return false;
      if (t.viewerRelation !== 'claimed' && role !== 'admin') return false;
      const {ok, error} = await rpcAgentTaskSubmitForReview(taskId);
      if (!ok) {
        dispatchOpenWorldToast(error ?? '提交验收失败');
        return false;
      }
      await refreshTasks();
      dispatchOpenWorldToast('已提交验收，任务进入待验收');
      pushMessage({
        title: '已提交验收',
        body: `「${t.title}」已进入待验收，请发单人处理。`,
        createdAt: new Date().toISOString(),
        category: 'task',
        taskId,
      });
      return true;
    },
    [tasks, refreshTasks, role, pushMessage],
  );

  const requesterResolveTaskReview = useCallback(
    async (taskId: string, outcome: 'pending_settlement' | 'in_progress'): Promise<boolean> => {
      const t = tasks.find((x) => x.id === taskId);
      if (!t || t.status !== 'pending_review') return false;
      if (t.viewerRelation !== 'published' && role !== 'admin') return false;
      const {ok, error} = await rpcAgentTaskPmfResolve(taskId, outcome);
      if (!ok) {
        dispatchOpenWorldToast(error ?? '验收操作失败');
        return false;
      }
      await refreshTasks();
      dispatchOpenWorldToast(outcome === 'pending_settlement' ? '验收已通过，进入待结算' : '已退回开发');
      pushMessage({
        title: outcome === 'pending_settlement' ? '验收通过' : '已退回开发',
        body:
          outcome === 'pending_settlement'
            ? `「${t.title}」已进入待结算；确认赏金已打给开发者后可点击「结算完成」。`
            : `「${t.title}」已退回开发中，接单者可继续修改并再次提交验收。`,
        createdAt: new Date().toISOString(),
        category: 'task',
        taskId,
      });
      return true;
    },
    [tasks, refreshTasks, role, pushMessage],
  );

  const requesterCompleteSettlement = useCallback(
    async (taskId: string): Promise<boolean> => {
      const t = tasks.find((x) => x.id === taskId);
      if (!t || t.status !== 'pending_settlement') return false;
      if (t.viewerRelation !== 'published' && role !== 'admin') return false;
      const {ok, error} = await rpcAgentTaskSettlementComplete(taskId);
      if (!ok) {
        dispatchOpenWorldToast(error ?? '结算确认失败');
        return false;
      }
      await refreshTasks();
      dispatchOpenWorldToast('已确认结算，任务已完成');
      pushMessage({
        title: '结算完成',
        body: `「${t.title}」已标记为已完成。`,
        createdAt: new Date().toISOString(),
        category: 'task',
        taskId,
      });
      return true;
    },
    [tasks, refreshTasks, role, pushMessage],
  );

  const updatePMF = useCallback(
    async (
      submissionId: string,
      patch: {
        pmfResult: PMFResult;
        reusabilityScore: number;
        pmfScore: number;
        feasibilityScore: number;
        stabilityScore: number;
        report: string;
      },
    ) => {
      const sub = submissions.find((s) => s.id === submissionId);
      if (!sub) return;

      const taskId = sub.taskId;
      const taskTitle = sub.taskTitle;
      const newStatus = patch.pmfResult === 'passed' ? 'pending_settlement' : 'in_progress';
      const {ok, error} = await rpcAgentTaskPmfResolve(taskId, newStatus);
      if (!ok) {
        dispatchOpenWorldToast(error ?? 'PMF 结案同步失败（需发布方或接单方账号）');
        return;
      }

      setSubmissions((prev) =>
        prev.map((s) => {
          if (s.id !== submissionId) return s;
          const passed = patch.pmfResult === 'passed';
          return {
            ...s,
            ...patch,
            distributionStatus: passed ? 'candidate_library' : s.distributionStatus,
          };
        }),
      );

      await refreshTasks();

      if (patch.pmfResult === 'passed') {
        pushMessage({
          title: 'PMF 验证通过',
          body: `方案「${taskTitle}」已通过评估并进入待结算；发单人确认打款后任务将结案。方案已进入 OpenWorld 方案备选库。`,
          createdAt: new Date().toISOString(),
          category: 'pmf',
          taskId,
        });
      }
      if (patch.pmfResult === 'pending_improvement') {
        pushMessage({
          title: 'PMF 待优化',
          body: `请根据评估报告修改后重新提交方案。「${taskTitle}」`,
          createdAt: new Date().toISOString(),
          category: 'pmf',
          taskId,
        });
      }
      if (patch.pmfResult === 'failed') {
        pushMessage({
          title: 'PMF 未通过',
          body: `方案未进入商业化环节，详情见评估报告。「${taskTitle}」`,
          createdAt: new Date().toISOString(),
          category: 'pmf',
          taskId,
        });
      }
    },
    [pushMessage, submissions, refreshTasks],
  );

  const saveProfile = useCallback((p: DeveloperProfile) => {
    setProfile(normalizeDeveloperProfile(p));
  }, []);

  const messages = useMemo(() => {
    const merged = [...localMessages, ...serverInbox];
    merged.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return merged;
  }, [localMessages, serverInbox]);

  const markMessageRead = useCallback((id: string) => {
    const serverId = parseServerNotificationAppMessageId(id);
    if (serverId) {
      void markOpenworldNotificationRead(serverId).then(({ok, error}) => {
        if (!ok && error && error !== 'not_signed_in') {
          dispatchOpenWorldToast(`标记已读失败：${error}`);
        }
      });
      setServerInbox((prev) => prev.map((m) => (m.id === id ? {...m, read: true} : m)));
      return;
    }
    setLocalMessages((prev) => prev.map((m) => (m.id === id ? {...m, read: true} : m)));
  }, []);

  const unreadCount = useMemo(() => messages.filter((m) => !m.read).length, [messages]);

  const hasAuthSession = authReady && sessionUid !== null;
  const canPublish = hasAuthSession && (role === 'requester' || role === 'admin');
  const canClaim = hasAuthSession && (role === 'developer' || role === 'admin');
  const canEvaluatePMF = role === 'validator' || role === 'admin';

  const value = useMemo(
    () => ({
      role,
      setRole,
      tasks,
      tasksLoading,
      submissions,
      profile,
      messages,
      publishTask,
      claimTask,
      submitAgentTaskBid,
      acceptAgentTaskBid,
      rejectAgentTaskBid,
      refreshTasks,
      sessionUid,
      authReady,
      abandonTask,
      submitSolution,
      submitTaskForReviewQuick,
      requesterResolveTaskReview,
      requesterCompleteSettlement,
      updatePMF,
      saveProfile,
      markMessageRead,
      unreadCount,
      canPublish,
      canClaim,
      canEvaluatePMF,
    }),
    [
      role,
      setRole,
      tasks,
      tasksLoading,
      submissions,
      profile,
      messages,
      publishTask,
      claimTask,
      submitAgentTaskBid,
      acceptAgentTaskBid,
      rejectAgentTaskBid,
      refreshTasks,
      sessionUid,
      authReady,
      abandonTask,
      submitSolution,
      submitTaskForReviewQuick,
      requesterResolveTaskReview,
      requesterCompleteSettlement,
      updatePMF,
      saveProfile,
      markMessageRead,
      unreadCount,
      canPublish,
      canClaim,
      canEvaluatePMF,
    ],
  );

  return <OpenWorldContext.Provider value={value}>{children}</OpenWorldContext.Provider>;
}

export function useOpenWorld() {
  const ctx = useContext(OpenWorldContext);
  if (!ctx) throw new Error('useOpenWorld must be used within OpenWorldProvider');
  return ctx;
}
