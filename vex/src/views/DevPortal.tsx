'use client';

import Link from 'next/link';
import {SettlementGateLink} from '@/components/settlement/SettlementGateLink';
import {useSearchParams} from 'next/navigation';
import {useEffect, useMemo, useState, type FormEvent} from 'react';
import {AgentTaskSolutionSubmitForm} from '@/components/quest-hub/AgentTaskSolutionSubmitForm';
import {normalizeDeveloperProfile} from '@/data/defaultProfile';
import {canAccessDevPortal} from '@/lib/auth/dev-portal-access';
import {useOpenWorld} from '../context/OpenWorldContext';
import {TASK_STATUS_LABEL} from '../lib/labels';

type Tab = 'profile' | 'tasks' | 'submit' | 'earnings';

export default function DevPortal() {
  const searchParams = useSearchParams();
  const {
    profile,
    saveProfile,
    tasks,
    submissions,
    abandonTask,
    canClaim,
    authReady,
    sessionUid,
    role,
    tasksLoading,
  } = useOpenWorld();
  const [tab, setTab] = useState<Tab>('profile');
  const [edit, setEdit] = useState(profile);
  const [taskId, setTaskId] = useState('');

  useEffect(() => {
    const tab = searchParams.get('tab');
    const tid = searchParams.get('task');
    if (tab === 'submit' || tab === 'tasks') setTab(tab);
    if (tid) setTaskId(tid);
  }, [searchParams]);

  /** 我作为接单方、且处于开发中的任务（方案提交与任务管理一致） */
  const myTasks = useMemo(
    () =>
      tasks.filter((t) => t.status === 'in_progress' && t.viewerRelation === 'claimed'),
    [tasks],
  );
  const myPending = useMemo(
    () =>
      tasks.filter(
        (t) =>
          (t.status === 'pending_review' || t.status === 'pending_settlement') &&
          t.viewerRelation === 'claimed',
      ),
    [tasks],
  );
  const myDone = useMemo(
    () => tasks.filter((t) => t.status === 'completed' && t.viewerRelation === 'claimed'),
    [tasks],
  );

  useEffect(() => {
    if (tasksLoading || !taskId) return;
    if (!myTasks.some((t) => t.id === taskId)) setTaskId('');
  }, [taskId, myTasks, tasksLoading]);

  const bountyTotal = useMemo(
    () => myDone.reduce((s, t) => s + t.bountyAmount, 0),
    [myDone],
  );

  const onSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    saveProfile(normalizeDeveloperProfile({...profile, ...edit}));
  };

  const tabs: {id: Tab; label: string}[] = [
    {id: 'profile', label: '人才档案'},
    {id: 'tasks', label: '任务管理'},
    {id: 'submit', label: '方案提交'},
    {id: 'earnings', label: '收益管理'},
  ];

  if (!authReady) {
    return (
      <div className="space-y-8 p-8 text-sm text-white/50">
        <p>加载中…</p>
      </div>
    );
  }

  if (!sessionUid) {
    return (
      <div className="space-y-8 p-8 text-sm text-white/50">
        <p>正在校验登录…</p>
      </div>
    );
  }

  if (!canAccessDevPortal(role, true)) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-white/10 bg-black/40 p-8 text-center text-white">
        <h1 className="text-xl font-medium">无权访问开发者中心</h1>
        <p className="text-sm text-white/60">此区仅对已登录的开发者或管理员开放。</p>
        <Link href="/" className="inline-block text-sm text-primary underline">
          返回首页
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-light">开发者中心 Dev Portal</h1>
        <p className="mt-2 max-w-2xl text-sm text-white/60">
          人才档案、方案提交（Agent 链接、测试账号、文档附件）、任务进度与收益明细。
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-4 py-2 text-sm transition-colors ${
              tab === t.id ? 'bg-white text-black' : 'text-white/70 hover:bg-white/10'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'profile' ? (
        <form onSubmit={onSaveProfile} className="liquid-glass max-w-2xl space-y-4 p-6">
          <h2 className="text-lg font-medium">人才档案</h2>
          <label className="block text-xs text-white/50">
            显示名
            <input
              value={edit.displayName}
              onChange={(e) => setEdit((x) => ({...x, displayName: e.target.value}))}
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs text-white/50">
            技术栈（逗号分隔）
            <input
              value={edit.techStacks.join('，')}
              onChange={(e) =>
                setEdit((x) => ({
                  ...x,
                  techStacks: e.target.value.split(/[,，]/).map((s) => s.trim()),
                }))
              }
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs text-white/50">
            黑客松获奖记录
            <input
              value={edit.hackathonWins}
              onChange={(e) => setEdit((x) => ({...x, hackathonWins: e.target.value}))}
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs text-white/50">
            个人简介
            <textarea
              rows={3}
              value={edit.bio}
              onChange={(e) => setEdit((x) => ({...x, bio: e.target.value}))}
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs text-white/50">
            作品链接（每行一个）
            <textarea
              rows={2}
              value={edit.portfolioLinks.join('\n')}
              onChange={(e) =>
                setEdit((x) => ({
                  ...x,
                  portfolioLinks: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                }))
              }
              className="mt-1 w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm"
            />
          </label>
          <div className="flex gap-6 text-sm text-white/60">
            <span>历史完成：{edit.completedCount} 单</span>
            <span>好评率：{edit.rating} / 5</span>
          </div>
          <button
            type="submit"
            className="rounded-xl bg-white px-5 py-2 text-sm font-semibold text-black hover:opacity-90"
          >
            保存档案
          </button>
        </form>
      ) : null}

      {tab === 'tasks' ? (
        <div className="space-y-6">
          <section className="liquid-glass p-6">
            <h2 className="text-lg font-medium">开发中</h2>
            {authReady && !sessionUid ? (
              <p className="mt-2 text-xs text-amber-400/90">请先登录后管理开发中任务。</p>
            ) : authReady && sessionUid && (role === 'requester' || role === 'validator') ? (
              <p className="mt-2 text-xs text-amber-400/90">切换为「开发者」可领取与放弃任务。</p>
            ) : null}
            <ul className="mt-4 space-y-3">
              {myTasks.length === 0 ? (
                <li className="text-sm text-white/45">暂无开发中任务，请在任务大厅领取。</li>
              ) : (
                myTasks.map((t) => (
                  <li
                    key={t.id}
                    className="flex flex-col justify-between gap-2 border-b border-white/10 py-2 last:border-0 md:flex-row md:items-center"
                  >
                    <div>
                      <div className="font-medium">{t.title}</div>
                      <div className="text-xs text-white/45">{t.id}</div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      {canClaim ? (
                        <button
                          type="button"
                          onClick={() => void abandonTask(t.id)}
                          className="shrink-0 rounded-lg border border-white/20 px-3 py-1.5 text-xs hover:bg-white/10"
                        >
                          放弃任务
                        </button>
                      ) : null}
                      <Link
                        href={`/quest-hub?task=${encodeURIComponent(t.id)}`}
                        className="shrink-0 rounded-lg border border-[#72e3ad]/40 bg-[#72e3ad]/10 px-3 py-1.5 text-xs font-medium text-[#72e3ad] hover:bg-[#72e3ad]/20"
                      >
                        进度与验收
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setTaskId(t.id);
                          setTab('submit');
                        }}
                        className="shrink-0 rounded-lg border border-white/20 px-3 py-1.5 text-xs text-white/80 hover:bg-white/10"
                      >
                        提交方案
                      </button>
                    </div>
                  </li>
                ))
              )}
            </ul>
          </section>
          <section className="liquid-glass p-6">
            <h2 className="text-lg font-medium">待验收 / 待结算</h2>
            <ul className="mt-4 space-y-2 text-sm text-white/70">
              {myPending.length === 0 ? (
                <li className="text-white/45">无</li>
              ) : (
                myPending.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {t.title}
                      <span className="text-white/45"> · {TASK_STATUS_LABEL[t.status]}</span>
                    </span>
                    <Link
                      href={`/quest-hub?task=${encodeURIComponent(t.id)}`}
                      className="shrink-0 rounded-lg border border-white/20 px-2 py-1 text-xs text-white/80 hover:bg-white/10"
                    >
                      查看任务
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </section>
          <section className="liquid-glass p-6">
            <h2 className="text-lg font-medium">已完成</h2>
            <ul className="mt-4 space-y-2 text-sm text-white/70">
              {myDone.length === 0 ? (
                <li className="text-white/45">无</li>
              ) : (
                myDone.map((t) => (
                  <li key={t.id}>
                    {t.title}{' '}
                    <span className="text-white/45">· {TASK_STATUS_LABEL[t.status]}</span>
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>
      ) : null}

      {tab === 'submit' ? (
        <div className="liquid-glass max-w-2xl space-y-4 p-6">
          <AgentTaskSolutionSubmitForm
            variant="devPortal"
            taskOptions={myTasks}
            taskId={taskId}
            onTaskIdChange={setTaskId}
            lead={
              <>
                <h2 className="text-lg font-medium">方案提交</h2>
                <p className="text-xs text-white/50">
                  请填写发单人验收所需信息：Agent 与仓库等{' '}
                  <strong className="text-white/70">HTTP 链接</strong>会写入任务并在任务详情展示；测试账号、说明与附件一并保存。
                </p>
              </>
            }
            onSuccess={() => setTaskId('')}
          />
        </div>
      ) : null}

      {tab === 'earnings' ? (
        <div className="liquid-glass max-w-2xl space-y-4 p-6">
          <h2 className="text-lg font-medium">收益管理</h2>
          <p className="text-xs text-white/50">
            任务赏金验收通过后自动计入平台托管余额；商业化分润按生态约定结算。
          </p>
          <dl className="grid gap-3 text-sm md:grid-cols-2">
            <div className="rounded-xl bg-black/30 p-4">
              <dt className="text-white/45">累计任务赏金（已完成汇总）</dt>
              <dd className="mt-1 text-2xl font-light tabular-nums">
                {bountyTotal.toLocaleString()} 元
              </dd>
            </div>
            <div className="rounded-xl bg-black/30 p-4">
              <dt className="text-white/45">生态分润</dt>
              <dd className="mt-1 text-2xl font-light tabular-nums">1,240 元</dd>
            </div>
          </dl>
          <div className="rounded-xl border border-white/10 p-4 text-xs text-white/55">
            <div className="font-medium text-white/75">最近明细</div>
            <ul className="mt-2 space-y-1">
              {submissions
                .filter((s) => s.pmfResult === 'passed')
                .slice(0, 4)
                .map((s) => (
                  <li key={s.id} className="flex justify-between gap-2">
                    <span className="truncate">{s.taskTitle}</span>
                    <span className="shrink-0 text-muted-foreground/80">已入账（模拟）</span>
                  </li>
                ))}
            </ul>
          </div>
          <SettlementGateLink className="inline-flex rounded-xl border border-white/20 px-5 py-2 text-sm hover:bg-white/10">
            前往资金结算提现
          </SettlementGateLink>
        </div>
      ) : null}
    </div>
  );
}
