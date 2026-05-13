'use client';

import {LayoutDashboard, Moon, PanelLeft, ShieldCheck, Sun, Users} from 'lucide-react';
import Link from 'next/link';
import {usePathname, useRouter} from 'next/navigation';
import {useEffect, useState, type ReactNode} from 'react';
import {buttonVariants} from '@/components/ui/button';
import {cn} from '@/lib/utils';
import {useOpenWorld} from '@/context/OpenWorldContext';

const CONSOLE_THEME_STORAGE_KEY = 'openworld-console-appearance';

type ConsoleAppearance = 'dark' | 'light';

function readStoredConsoleAppearance(): ConsoleAppearance | null {
  if (typeof window === 'undefined') return null;
  const v = localStorage.getItem(CONSOLE_THEME_STORAGE_KEY);
  return v === 'light' || v === 'dark' ? v : null;
}

function navLinkClass(active: boolean): string {
  return `flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    active ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
  }`;
}

export default function ConsoleLayout({children}: {children: ReactNode}) {
  const {role, sessionUid, authReady} = useOpenWorld();
  const router = useRouter();
  const pathname = usePathname() ?? '/console';
  const [appearance, setAppearance] = useState<ConsoleAppearance>('dark');

  useEffect(() => {
    const stored = readStoredConsoleAppearance();
    if (stored) setAppearance(stored);
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!sessionUid || role !== 'admin') {
      router.replace('/');
    }
  }, [authReady, sessionUid, role, router]);

  const setConsoleAppearance = (next: ConsoleAppearance) => {
    setAppearance(next);
    try {
      localStorage.setItem(CONSOLE_THEME_STORAGE_KEY, next);
    } catch {
      /* ignore quota */
    }
  };

  const scopeClass = appearance === 'light' ? 'console-theme-light' : 'console-theme-dark';

  if (!authReady || !sessionUid || role !== 'admin') {
    return (
      <div
        className={cn(
          scopeClass,
          'flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground',
        )}
      >
        正在校验权限…
      </div>
    );
  }

  return (
    <div className={cn(scopeClass, 'flex min-h-screen w-full')}>
      <aside className="sticky top-0 flex h-screen w-56 shrink-0 flex-col border-r border-border bg-muted/30 px-3 py-6">
        <div className="px-2 pb-6">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            OpenWorld
          </div>
          <div className="mt-1 text-lg font-semibold tracking-tight">运营控制台</div>
          <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
            任务与用户偏好来自 Supabase；需在库中授予管理员角色后使用全部能力。
          </p>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          <Link href="/console" className={navLinkClass(pathname === '/console')}>
            <LayoutDashboard size={18} aria-hidden />
            概览
          </Link>
          <Link
            href="/console/tasks"
            className={navLinkClass(pathname.startsWith('/console/tasks'))}
          >
            <ShieldCheck size={18} aria-hidden />
            任务审核
          </Link>
          <Link
            href="/console/users"
            className={navLinkClass(pathname.startsWith('/console/users'))}
          >
            <Users size={18} aria-hidden />
            用户管理
          </Link>
        </nav>
        <div className="mt-auto space-y-3 border-t border-border pt-4">
          <div className="px-2">
            <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              外观
            </div>
            <div className="mt-2 flex gap-1 rounded-lg bg-muted/60 p-1">
              <button
                type="button"
                onClick={() => setConsoleAppearance('light')}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors',
                  appearance === 'light'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Sun size={14} aria-hidden />
                浅色
              </button>
              <button
                type="button"
                onClick={() => setConsoleAppearance('dark')}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors',
                  appearance === 'dark'
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Moon size={14} aria-hidden />
                深色
              </button>
            </div>
          </div>
          <Link
            href="/"
            className={cn(buttonVariants({variant: 'outline', size: 'sm'}), 'inline-flex w-full gap-2')}
          >
            <PanelLeft size={16} aria-hidden />
            返回前台
          </Link>
        </div>
      </aside>
      <div className="min-h-screen flex-1 overflow-auto bg-background">
        <div className="border-b border-border px-6 py-4">
          <div className="text-xs text-muted-foreground">内部 · 仅平台管理员</div>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
