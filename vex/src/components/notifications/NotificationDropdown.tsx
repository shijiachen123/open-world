'use client';

import {Bell} from 'lucide-react';
import Link from 'next/link';
import {useEffect, useRef, useState} from 'react';
import {useOpenWorld} from '@/context/OpenWorldContext';
import {cn} from '@/lib/utils';
import {NotificationsPanel} from './NotificationsPanel';

export function NotificationDropdown() {
  const {unreadCount} = useOpenWorld();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  return (
    <div className="relative shrink-0" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'relative rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
          open && 'bg-muted text-foreground',
        )}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="通知"
      >
        <Bell size={20} />
        {unreadCount > 0 ? (
          <span
            className="absolute right-1 top-1 size-2 rounded-full bg-red-500 ring-2 ring-background"
            aria-hidden
          />
        ) : null}
      </button>

      {open ? (
        <div
          className="absolute right-0 top-[calc(100%+10px)] z-[130] w-[min(100vw-1.5rem,400px)] overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-xl"
          role="dialog"
          aria-label="通知列表"
        >
          <div className="border-b border-border px-3 py-2">
            <p className="text-sm font-semibold">通知</p>
            {unreadCount > 0 ? (
              <p className="text-[11px] text-muted-foreground">{unreadCount} 条未读</p>
            ) : (
              <p className="text-[11px] text-muted-foreground">全部已读</p>
            )}
          </div>
          <NotificationsPanel variant="dropdown" onAfterNavigate={() => setOpen(false)} />
          <div className="shrink-0 border-t border-border p-2">
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="block rounded-lg py-2 text-center text-sm font-medium text-primary hover:bg-muted/60"
            >
              查看所有通知
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
