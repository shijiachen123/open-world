'use client';

import {
  Bell,
  CheckCircle2,
  Clock,
  Coins,
  MessageCircle,
} from 'lucide-react';
import Link from 'next/link';
import {useMemo, useState} from 'react';
import {useOpenWorld} from '@/context/OpenWorldContext';
import {formatRelativeTime} from '@/lib/formatRelativeTime';
import {messageMatchesTab, type NotificationTab} from '@/lib/notifications';
import {cn} from '@/lib/utils';
import type {AppMessage} from '@/types/openworld';

const TABS: Array<{id: NotificationTab; label: string}> = [
  {id: 'all', label: '全部'},
  {id: 'task', label: '任务'},
  {id: 'funds', label: '资金'},
  {id: 'system', label: '系统'},
];

function rowIcon(m: AppMessage) {
  if (m.category === 'payout') {
    return {Icon: Coins, className: 'text-amber-600 dark:text-amber-400'};
  }
  if (m.category === 'dm') {
    return {Icon: MessageCircle, className: 'text-violet-600 dark:text-violet-400'};
  }
  if (m.category === 'pmf') {
    return {Icon: Clock, className: 'text-sky-600 dark:text-sky-400'};
  }
  if (m.category === 'system') {
    return {Icon: Bell, className: 'text-muted-foreground'};
  }
  return {Icon: CheckCircle2, className: 'text-emerald-600 dark:text-emerald-400'};
}

export function NotificationsPanel({
  variant,
  onAfterNavigate,
}: {
  variant: 'dropdown' | 'page';
  onAfterNavigate?: () => void;
}) {
  const {messages, markMessageRead, tasks} = useOpenWorld();
  const [tab, setTab] = useState<NotificationTab>('all');
  const filtered = useMemo(
    () => messages.filter((m) => messageMatchesTab(m, tab)),
    [messages, tab],
  );

  const taskTitle = (id: string | null | undefined) => {
    if (!id) return '';
    return tasks.find((t) => t.id === id)?.title ?? id;
  };

  const onRowActivate = (m: AppMessage) => {
    if (!m.read) markMessageRead(m.id);
  };

  return (
    <div className={cn(variant === 'dropdown' && 'flex max-h-[min(70vh,440px)] flex-col')}>
      <div className="shrink-0 border-b border-border px-2 pt-2 pb-1.5">
        <div className="flex gap-0.5 rounded-lg bg-muted/50 p-0.5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'min-w-0 flex-1 rounded-md px-2 py-1.5 text-center text-xs font-medium transition-colors',
                tab === t.id
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <ul
        className={cn(
          'min-h-0 flex-1 divide-y divide-border overflow-y-auto overscroll-contain',
          variant === 'page' && 'rounded-xl border border-border',
        )}
        role="list"
      >
        {filtered.length === 0 ? (
          <li className="px-4 py-8 text-center text-sm text-muted-foreground">暂无通知</li>
        ) : (
          filtered.map((m) => {
            const {Icon, className: iconClass} = rowIcon(m);
            const rel = formatRelativeTime(m.createdAt);
            const tTitle = taskTitle(m.taskId);
            const rowClass = cn(
              'flex gap-3 px-3 py-2.5 text-left transition-colors outline-none',
              m.taskId && 'cursor-pointer hover:bg-muted/50',
              !m.read && 'bg-sky-500/10 dark:bg-sky-500/15',
            );
            const body = (
              <>
                <div
                  className={cn(
                    'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted/80',
                    iconClass,
                  )}
                  aria-hidden
                >
                  <Icon className="size-4" />
                </div>
                <div className="min-w-0 flex-1 text-left">
                  <p className="text-sm font-semibold leading-snug text-foreground">{m.title}</p>
                  {m.taskId ? (
                    <p className="mt-0.5 text-sm font-medium text-primary/90">关联任务：{tTitle}</p>
                  ) : null}
                  <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {m.body}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{rel}</p>
                </div>
              </>
            );

            if (m.taskId) {
              return (
                <li key={m.id}>
                  <Link
                    href={`/quest-hub?task=${encodeURIComponent(m.taskId)}`}
                    scroll={false}
                    onClick={() => {
                      onRowActivate(m);
                      onAfterNavigate?.();
                    }}
                    className={rowClass}
                  >
                    {body}
                  </Link>
                </li>
              );
            }

            return (
              <li key={m.id}>
                <div onClick={() => onRowActivate(m)} className={rowClass}>
                  {body}
                </div>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}
