'use client';

import {useCallback, useState} from 'react';
import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {OpenWorldBuiltinAvatarSprite} from '@/components/ui/OpenWorldBuiltinAvatarSprite';
import {useOpenWorld} from '@/context/OpenWorldContext';
import {parseBuiltinAvatarRef} from '@/lib/avatars/builtin-sprite';
import {formatTaskBounty} from '@/lib/fiatDisplay';
import {TASK_STATUS_LABEL, TASK_TYPE_LABEL} from '@/lib/labels';
import {cn} from '@/lib/utils';
import type {QuestTask} from '@/types/openworld';

/** 稳定可用的封面图（Unsplash） */
const TASK_COVER_IMAGES = [
  'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=900&q=80',
  'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=900&q=80',
  'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=900&q=80',
  'https://images.unsplash.com/photo-1555949963-aa79dcee981c?w=900&q=80',
  'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=900&q=80',
];

/** 每次 hover 随机高饱和色，用于封面叠影与头像描边 */
function randomAccentColor(): string {
  const h = Math.floor(Math.random() * 360);
  const s = 72 + Math.floor(Math.random() * 28);
  const l = 52 + Math.floor(Math.random() * 18);
  return `hsl(${h} ${s}% ${l}%)`;
}

function stackedAccentShadow(color: string): string {
  return Array.from({length: 8}, (_, i) => {
    const n = i + 1;
    return `-${n}px ${n}px 0 0 ${color}`;
  }).join(', ');
}

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = Math.imul(31, h) + id.charCodeAt(i);
  return Math.abs(h);
}

function formatRelativeZh(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '—';
  const days = Math.floor((Date.now() - t) / 86400000);
  if (days <= 0) return '今日更新';
  if (days === 1) return '1 天前更新';
  if (days < 30) return `${days} 天前更新`;
  const mo = Math.floor(days / 30);
  return `${mo} 个月前更新`;
}

function statusBadgeClass(status: QuestTask['status']): string {
  switch (status) {
    case 'pending_claim':
      return 'bg-[#e42121] text-white';
    case 'in_progress':
      return 'bg-emerald-600 text-white';
    case 'pending_review':
      return 'bg-amber-500 text-black';
    case 'pending_settlement':
      return 'bg-sky-600 text-white';
    case 'completed':
      return 'bg-neutral-600 text-white';
    case 'cancelled':
      return 'bg-neutral-700 text-neutral-200';
    default:
      return 'bg-neutral-600 text-white';
  }
}

type Props = {
  task: QuestTask;
  onClaim: (taskId: string) => Promise<boolean>;
  onOpenDetail: (taskId: string) => void;
  onBeginClaimBid?: (task: QuestTask) => void;
};

export function QuestHubTaskCard({task, onClaim, onOpenDetail, onBeginClaimBid}: Props) {
  const {canClaim, role, sessionUid, authReady} = useOpenWorld();
  const [cardHovered, setCardHovered] = useState(false);
  const [hoverAccent, setHoverAccent] = useState<string | null>(null);

  const handleCardEnter = useCallback(() => {
    setHoverAccent(randomAccentColor());
    setCardHovered(true);
  }, []);

  const handleCardLeave = useCallback(() => {
    setCardHovered(false);
  }, []);

  const cover =
    task.coverImageUrl?.trim() ||
    TASK_COVER_IMAGES[hashId(task.id) % TASK_COVER_IMAGES.length];

  const tags = [TASK_TYPE_LABEL[task.type], ...task.tags].slice(0, 5);

  const bountyDisplay =
    task.type === 'hackathon' && task.hackathonPrizePool
      ? `${formatTaskBounty(task.hackathonPrizePool, task.bountyCurrency)}（池）`
      : formatTaskBounty(task.bountyAmount, task.bountyCurrency);

  const showClaimTaskCta =
    task.status === 'pending_claim' &&
    canClaim &&
    !task.viewerHasPendingBid &&
    task.viewerRelation !== 'published';

  const pubAvatarRaw = task.publisherAvatarUrl?.trim() ?? '';
  const pubBuiltin = parseBuiltinAvatarRef(pubAvatarRaw);
  const pubImg =
    pubBuiltin == null && pubAvatarRaw && !pubAvatarRaw.toLowerCase().startsWith('builtin:')
      ? pubAvatarRaw
      : null;

  const claimLine =
    task.claimedDeveloperCount && task.claimedDeveloperCount > 0
      ? `${task.claimedDeveloperCount} 人已接单 / 投标中`
      : '招募中 · 欢迎领取';

  return (
    <article id={`quest-task-${task.id}`} className="scroll-mt-28">
      <div
        tabIndex={0}
        role="button"
        aria-label={`查看任务详情：${task.title}`}
        className="rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        onClick={() => onOpenDetail(task.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenDetail(task.id);
          }
        }}
      >
        <div
          className={cn(
            'relative w-full cursor-pointer overflow-hidden rounded-2xl border border-white/10 bg-[#1b1a1a] text-[#e6e6ea] shadow-lg transition-shadow duration-200',
            cardHovered && 'shadow-xl',
          )}
          onMouseEnter={handleCardEnter}
          onMouseLeave={handleCardLeave}
        >
          <div className="relative h-[180px] w-full shrink-0 overflow-hidden">
            <div
              className={cn(
                'absolute inset-0 z-0 origin-top-left transition-[transform,box-shadow] duration-200 ease-out will-change-transform',
                cardHovered && 'translate-x-2 -translate-y-2',
              )}
              style={{
                boxShadow:
                  cardHovered && hoverAccent ? stackedAccentShadow(hoverAccent) : undefined,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- 外部任务封面 URL */}
              <img src={cover} alt="" className="h-[180px] w-full object-cover" />
            </div>
            {cardHovered && hoverAccent ? (
              <div
                className="pointer-events-none absolute inset-0 z-[1] mix-blend-screen transition-opacity duration-200"
                style={{
                  background: `linear-gradient(165deg, ${hoverAccent} 0%, transparent 55%)`,
                  opacity: 0.35,
                }}
                aria-hidden
              />
            ) : null}
            <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
            <span
              className={cn(
                'absolute left-2 top-2 z-[2] rounded px-1.5 py-0.5 text-[10px] font-black tracking-wide',
                statusBadgeClass(task.status),
              )}
            >
              {TASK_STATUS_LABEL[task.status]}
            </span>
            <span className="absolute bottom-2 left-2 z-[2] rounded bg-[#3b3535]/95 px-1.5 py-0.5 text-[10px] font-light text-[#e6e6ea]">
              {bountyDisplay} · {formatRelativeZh(task.updatedAt ?? task.createdAt)}
            </span>
          </div>

          <div className="flex flex-row gap-2.5 px-3 pb-3 pt-2.5">
            <div className="relative shrink-0">
              <Avatar
                className="size-10 cursor-pointer transition-[box-shadow] duration-200"
                style={{
                  boxShadow:
                    cardHovered && hoverAccent
                      ? `0 0 0 2px ${hoverAccent}, 0 0 0 4px #1b1a1a`
                      : '0 0 0 2px rgba(255,255,255,0.1), 0 0 0 4px #1b1a1a',
                }}
              >
                {pubBuiltin != null ? (
                  <AvatarFallback className="overflow-hidden rounded-full bg-transparent p-0">
                    <OpenWorldBuiltinAvatarSprite index={pubBuiltin} className="size-full" />
                  </AvatarFallback>
                ) : (
                  <>
                    {pubImg ? <AvatarImage src={pubImg} alt="" /> : null}
                    <AvatarFallback className="bg-gradient-to-br from-[#371f05] via-[#8b7600] to-[#a8eb12] text-[10px] font-bold text-black">
                      发
                    </AvatarFallback>
                  </>
                )}
              </Avatar>
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <h3
                className="max-w-[260px] cursor-pointer truncate text-[15px] font-black leading-tight tracking-tight transition-colors"
                style={{
                  color: cardHovered && hoverAccent ? hoverAccent : '#e6e6ea',
                }}
              >
                {task.title}
              </h3>
              <div className="flex flex-col gap-0.5 text-[11px] font-normal text-[#d8d5d5]">
                <span className="cursor-default">{TASK_TYPE_LABEL[task.type]}</span>
                <span className="cursor-default text-[#d8d5d5]/90">截止 {task.deadline}</span>
                <span className="text-[10px] text-[#b0adad]">{claimLine}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-[#494747] px-2.5 py-0.5 text-[11px] text-[#d8d5d5] transition-colors hover:bg-[#4f4f4f]"
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div
            className="border-t border-white/10 bg-black/25 px-3 py-3 text-[11px] text-[#c8c5c5]"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <dl className="grid grid-cols-2 gap-2 text-[#e6e6ea]">
              <div>
                <dt className="text-[#9a9797]">交付标准</dt>
                <dd className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#d8d5d5]">
                  {task.acceptanceCriteria}
                </dd>
              </div>
              <div>
                <dt className="text-[#9a9797]">赏金</dt>
                <dd className="mt-0.5 text-[11px] font-semibold text-[#e6e6ea]">{bountyDisplay}</dd>
              </div>
            </dl>
            {task.hackathonSponsor ? (
              <p className="mt-2 text-[10px] text-[#9a9797]">赞助商：{task.hackathonSponsor}</p>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {showClaimTaskCta ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onBeginClaimBid) onBeginClaimBid(task);
                    else void onClaim(task.id);
                  }}
                  className="rounded-full bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                >
                  领取任务
                </button>
              ) : null}
              {task.status === 'pending_claim' && canClaim && task.viewerHasPendingBid ? (
                <span className="rounded-full border border-white/15 bg-white/5 px-3 py-2 text-[11px] text-[#c8c5c5]">
                  已投标，等待需求方处理
                </span>
              ) : null}
              {task.status === 'pending_claim' && authReady && !sessionUid ? (
                <span className="text-[11px] text-[#9a9797]">请先登录后再领取任务</span>
              ) : null}
              {task.status === 'pending_claim' &&
              authReady &&
              sessionUid &&
              !canClaim &&
              (role === 'requester' || role === 'validator') ? (
                <span className="text-[11px] text-[#9a9797]">切换为「开发者」以领取</span>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
