'use client';

import {Gem, Layers2, Sprout} from 'lucide-react';
import {useMemo} from 'react';
import {formatTaskBounty} from '@/lib/fiatDisplay';
import {TASK_TYPE_LABEL} from '@/lib/labels';
import type {QuestTask} from '@/types/openworld';

const TOP_N = 3;

function effectiveBounty(t: QuestTask): number {
  if (t.type === 'hackathon' && (t.hackathonPrizePool ?? 0) > 0) return t.hackathonPrizePool!;
  return t.bountyAmount;
}

function reuseRankValue(t: QuestTask): number {
  if (t.reuseScore != null) return t.reuseScore;
  const blob = `${t.description}${t.acceptanceCriteria}`;
  let s = 35;
  if (/复用|模板|组件|SDK|编排|Helm|API|可配置/.test(blob)) s += 28;
  return Math.min(99, s + Math.floor(Math.min(effectiveBounty(t), 25000) / 2500));
}

function beginnerRankValue(t: QuestTask): number {
  if (t.beginnerScore != null) return t.beginnerScore;
  const blob = `${t.title}${t.description}`;
  let s = 38;
  if (/轻量|入门|教练|陪伴|兴趣|打卡|中文/.test(blob)) s += 28;
  if (effectiveBounty(t) > 0 && effectiveBounty(t) < 9000) s += 15;
  if (t.type === 'c2c_agent') s += 10;
  return Math.min(99, s);
}

function formatDeadlineCn(deadline: string): string {
  const [y, m, d] = deadline.split('-').map(Number);
  if (!y || !m || !d) return deadline;
  return `${y}年${m}月${d}日`;
}

function bountyLine(t: QuestTask): string {
  if (t.type === 'hackathon' && t.hackathonPrizePool)
    return formatTaskBounty(t.hackathonPrizePool, t.bountyCurrency);
  return formatTaskBounty(t.bountyAmount, t.bountyCurrency);
}

type Accent = {
  border: string;
  badge: string;
  glow: string;
  Icon: typeof Gem;
  iconClass: string;
  pill: string;
};

const ACCENTS: Record<'bounty' | 'reuse' | 'beginner', Accent> = {
  bounty: {
    border: 'border-teal-400/35 shadow-[0_0_40px_-12px_rgba(45,212,191,0.35)]',
    badge: 'bg-teal-500/20 text-teal-100 ring-1 ring-teal-400/35',
    glow: 'from-teal-400/12 via-transparent to-transparent',
    Icon: Gem,
    iconClass: 'text-teal-400/55',
    pill: 'bg-teal-500/15 text-teal-50 ring-1 ring-teal-400/25',
  },
  reuse: {
    border: 'border-violet-400/35 shadow-[0_0_40px_-12px_rgba(167,139,250,0.3)]',
    badge: 'bg-violet-500/20 text-violet-100 ring-1 ring-violet-400/35',
    glow: 'from-violet-400/12 via-transparent to-transparent',
    Icon: Layers2,
    iconClass: 'text-violet-400/55',
    pill: 'bg-violet-500/15 text-violet-50 ring-1 ring-violet-400/25',
  },
  beginner: {
    border: 'border-amber-400/40 shadow-[0_0_40px_-12px_rgba(251,191,36,0.28)]',
    badge: 'bg-amber-500/18 text-amber-100 ring-1 ring-amber-400/35',
    glow: 'from-amber-400/14 via-transparent to-transparent',
    Icon: Sprout,
    iconClass: 'text-amber-400/55',
    pill: 'bg-amber-500/15 text-amber-50 ring-1 ring-amber-400/28',
  },
};

function TaskMiniCard({
  task,
  variant,
  accent,
  onSelectTask,
}: {
  task: QuestTask;
  variant: 'bounty' | 'reuse' | 'beginner';
  accent: Accent;
  onSelectTask: (taskId: string) => void;
}) {
  const CardIcon = variant === 'bounty' ? Gem : variant === 'reuse' ? Layers2 : Sprout;
  const typeShort = TASK_TYPE_LABEL[task.type];
  const meta = [typeShort, task.tags[0]].filter(Boolean).join(' · ');

  const footerPrimary =
    variant === 'bounty'
      ? {main: formatDeadlineCn(task.deadline), sub: '截止日期'}
      : variant === 'reuse'
        ? {main: `${reuseRankValue(task)}`, sub: '复用指数'}
        : {main: `${beginnerRankValue(task)}`, sub: '友好度'};

  const footerTag =
    variant === 'bounty'
      ? {text: bountyLine(task), sub: '赏金 / 奖金池'}
      : variant === 'reuse'
        ? {text: '组件化潜力', sub: 'PMF 友好'}
        : {text: '上手友好', sub: '文档齐全'};

  return (
    <button
      type="button"
      onClick={() => onSelectTask(task.id)}
      className="group w-full rounded-xl border-0 bg-black/35 px-4 py-3 text-left transition hover:bg-black/45"
    >
      <div className="flex gap-3">
        <div
          className={`flex size-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${accent.glow}`}
          aria-hidden
        >
          <CardIcon className={`size-4 ${accent.iconClass}`} strokeWidth={1.5} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold leading-snug text-foreground group-hover:text-white">{task.title}</div>
          <div className="mt-0.5 truncate text-[11px] text-white/45">{meta}</div>
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-white/55">{task.description}</p>
        </div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-2 pt-3">
        <div>
          <div className="text-sm font-medium tabular-nums text-white/90">{footerPrimary.main}</div>
          <div className="text-[10px] uppercase tracking-wider text-white/40">{footerPrimary.sub}</div>
        </div>
        <div className="text-right">
          <span
            className={`inline-flex max-w-[min(100%,11rem)] items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium ${accent.pill}`}
          >
            <Gem className="size-3 shrink-0 opacity-90" strokeWidth={2} aria-hidden />
            <span className="truncate">{footerTag.text}</span>
          </span>
          <div className="mt-1 text-[10px] text-white/38">{footerTag.sub}</div>
        </div>
      </div>
    </button>
  );
}

export default function QuestHubSpotlightColumns({
  tasks,
  onSelectTask,
}: {
  tasks: QuestTask[];
  onSelectTask: (taskId: string) => void;
}) {
  const {topBounty, topReuse, topBeginner} = useMemo(() => {
    const list = [...tasks];
    const byBounty = [...list].sort((a, b) => effectiveBounty(b) - effectiveBounty(a)).slice(0, TOP_N);
    const byReuse = [...list].sort((a, b) => reuseRankValue(b) - reuseRankValue(a)).slice(0, TOP_N);
    const byBeginner = [...list].sort((a, b) => beginnerRankValue(b) - beginnerRankValue(a)).slice(0, TOP_N);
    return {topBounty: byBounty, topReuse: byReuse, topBeginner: byBeginner};
  }, [tasks]);

  const columns: {
    id: 'bounty' | 'reuse' | 'beginner';
    badge: string;
    caption: string;
    items: QuestTask[];
  }[] = [
    {
      id: 'bounty',
      badge: '赏金金额最高',
      caption: '按托管赏金或黑客松奖金池排序',
      items: topBounty,
    },
    {
      id: 'reuse',
      badge: '复用价值最高',
      caption: '偏向组件化、模板化与生态二次分发潜力',
      items: topReuse,
    },
    {
      id: 'beginner',
      badge: '新手快速上手',
      caption: '交付粒度清晰、适合首轮接单练习',
      items: topBeginner,
    },
  ];

  return (
    <section className="space-y-4" aria-labelledby="quest-spotlight-heading">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="quest-spotlight-heading" className="text-lg font-medium tracking-tight text-foreground">
            精选专栏
          </h2>
          <p className="mt-1 max-w-2xl text-xs text-white/50">点击卡片查看任务详情。</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {columns.map((col) => {
          const accent = ACCENTS[col.id];
          const IconHead = accent.Icon;
          return (
            <div
              key={col.id}
              className={`relative flex flex-col rounded-2xl border bg-black/50 p-4 backdrop-blur-md ${accent.border}`}
            >
              <div
                className={`pointer-events-none absolute inset-x-0 top-0 h-24 rounded-t-2xl bg-gradient-to-b ${accent.glow}`}
                aria-hidden
              />
              <header className="relative z-[1] mb-4 flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <span className={`inline-flex rounded-lg px-3 py-1 text-xs font-semibold ${accent.badge}`}>
                    {col.badge}
                  </span>
                  <p className="text-[11px] leading-snug text-white/45">{col.caption}</p>
                </div>
                <IconHead className={`size-5 shrink-0 ${accent.iconClass}`} strokeWidth={1.5} aria-hidden />
              </header>

              <div className="relative z-[1] flex flex-col gap-2.5">
                {col.items.map((task) => (
                  <TaskMiniCard
                    key={`${col.id}-${task.id}`}
                    task={task}
                    variant={col.id}
                    accent={accent}
                    onSelectTask={onSelectTask}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

