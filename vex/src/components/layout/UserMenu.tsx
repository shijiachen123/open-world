'use client';

import type {User} from '@supabase/supabase-js';
import {
  Bell,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  ListTodo,
  LogOut,
  Settings,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {useAccount, useDisconnect} from 'wagmi';

import {clearOpenWorldStorage} from '@/context/OpenWorldContext';
import {useOpenWorld} from '@/context/OpenWorldContext';
import {resolveDeveloperProfileAvatar} from '@/lib/avatars/resolve-openworld-avatar';
import {formatUserProfile} from '@/lib/auth/getProfile';
import {getSupabaseBrowserClient} from '@/lib/supabase/client';
import {cn} from '@/lib/utils';
import {OpenWorldBuiltinAvatarSprite} from '@/components/ui/OpenWorldBuiltinAvatarSprite';
import type {UserRole} from '@/types/openworld';

async function signOutSupabaseEverywhere(): Promise<void> {
  try {
    await fetch('/api/auth/sign-out', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {'Content-Type': 'application/json'},
      body: '{}',
    });
  } catch {
    /* 网络错误时仅走下方浏览器登出 */
  }
  try {
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut({scope: 'global'});
  } catch {
    /* 未配置 Supabase */
  }
}

const LOCALE_KEY = 'openworld_locale_v1';
export type AppLocale = 'zh' | 'en';

function readLocale(): AppLocale {
  if (typeof window === 'undefined') return 'zh';
  try {
    const v = localStorage.getItem(LOCALE_KEY);
    return v === 'en' ? 'en' : 'zh';
  } catch {
    return 'zh';
  }
}

export function getStoredLocale(): AppLocale {
  return readLocale();
}

type UserMenuProps = {
  sessionUser: User;
};

function taskLinksForRole(
  role: UserRole,
): Array<{href: string; label: string; icon: typeof Briefcase}> {
  if (role === 'requester') {
    return [{href: '/quest-hub?workspace=published', label: '我发布的任务', icon: Briefcase}];
  }
  if (role === 'developer') {
    return [{href: '/quest-hub?workspace=assigned', label: '我接的任务', icon: ListTodo}];
  }
  if (role === 'admin') {
    return [
      {href: '/quest-hub?workspace=published', label: '我发布的任务', icon: Briefcase},
      {href: '/quest-hub?workspace=assigned', label: '我接的任务', icon: ListTodo},
    ];
  }
  return [{href: '/quest-hub?workspace=assigned', label: '我接的任务', icon: ListTodo}];
}

export default function UserMenu({sessionUser}: UserMenuProps) {
  const authProfile = formatUserProfile(sessionUser);
  const {role, unreadCount, profile} = useOpenWorld();
  const {isConnected} = useAccount();
  const {disconnect} = useDisconnect();
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<'root' | 'language'>('root');
  const [locale, setLocale] = useState<AppLocale>('zh');
  const [signOutLoading, setSignOutLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const avatarResolved = resolveDeveloperProfileAvatar(
    profile,
    sessionUser.id,
    authProfile.avatarUrl,
  );
  const taskLinks = taskLinksForRole(role);

  useEffect(() => {
    setLocale(readLocale());
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setPanel('root');
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  useEffect(() => {
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
  }, [locale]);

  const setLocaleAndStore = (next: AppLocale) => {
    setLocale(next);
    if (typeof window !== 'undefined') localStorage.setItem(LOCALE_KEY, next);
    setPanel('root');
    setOpen(false);
  };

  const close = () => {
    setOpen(false);
    setPanel('root');
  };

  const onLogout = async () => {
    setSignOutLoading(true);
    close();
    try {
      await signOutSupabaseEverywhere();
      if (isConnected) {
        disconnect();
      }
      clearOpenWorldStorage();
      if (typeof window !== 'undefined') localStorage.removeItem(LOCALE_KEY);
      window.location.replace('/');
    } catch {
      setSignOutLoading(false);
    }
  };

  const menuItemClass =
    'flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm text-foreground transition hover:bg-muted';

  const signOutOverlay =
    signOutLoading && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="status"
            aria-busy="true"
            aria-live="polite"
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-background/75 backdrop-blur-sm"
          >
            <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-card px-10 py-8 shadow-lg">
              <span
                className="inline-block size-9 shrink-0 animate-spin rounded-full border-2 border-muted-foreground/35 border-t-foreground"
                aria-hidden
              />
              <p className="text-sm font-medium text-foreground">正在退出登录…</p>
              <p className="max-w-[240px] text-center text-xs text-muted-foreground">
                正在安全结束会话并清理本地状态，请稍候。
              </p>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="relative shrink-0" ref={wrapRef}>
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          setPanel('root');
        }}
        className={cn(
          'flex size-9 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-border bg-muted text-sm font-semibold text-foreground outline-none transition hover:bg-muted/80',
        )}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="账户菜单"
      >
        {avatarResolved.kind === 'image' ? (
          // eslint-disable-next-line @next/next/no-img-element -- 含 data URL 与第三方 OAuth 头像
          <img src={avatarResolved.src} alt="" className="size-full object-cover" />
        ) : (
          <OpenWorldBuiltinAvatarSprite index={avatarResolved.index} className="size-full" />
        )}
      </button>

      {open ? (
        <div
          className="absolute right-0 top-[calc(100%+8px)] z-[120] min-w-[248px] overflow-hidden rounded-xl border border-border bg-card py-1 text-foreground shadow-lg"
          role="menu"
        >
          {panel === 'root' ? (
            <>
              <Link href="/profile" role="menuitem" className={menuItemClass} onClick={close}>
                <UserRound size={16} className="shrink-0 text-muted-foreground" aria-hidden />
                我的主页
              </Link>
              {taskLinks.map((t) => {
                const Icon = t.icon;
                return (
                  <Link key={t.href} href={t.href} role="menuitem" className={menuItemClass} onClick={close}>
                    <Icon size={16} className="shrink-0 text-muted-foreground" aria-hidden />
                    {t.label}
                  </Link>
                );
              })}
              <Link href="/notifications" role="menuitem" className={menuItemClass} onClick={close}>
                <span className="relative inline-flex shrink-0">
                  <Bell size={16} className="text-muted-foreground" aria-hidden />
                  {unreadCount > 0 ? (
                    <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold leading-none text-primary-foreground">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  ) : null}
                </span>
                通知
              </Link>
              <Link href="/settlement" role="menuitem" className={menuItemClass} onClick={close}>
                <CreditCard size={16} className="shrink-0 text-muted-foreground" aria-hidden />
                资金结算
              </Link>
              <Link href="/account/settings" role="menuitem" className={menuItemClass} onClick={close}>
                <Settings size={16} className="shrink-0 text-muted-foreground" aria-hidden />
                账户设置
              </Link>
              <div className="my-1 h-px bg-border" role="separator" />
              <button
                type="button"
                role="menuitem"
                onClick={() => setPanel('language')}
                className={cn(menuItemClass, 'justify-between')}
              >
                语言
                <ChevronRight size={16} className="shrink-0 text-muted-foreground" />
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={signOutLoading}
                aria-busy={signOutLoading}
                onClick={() => void onLogout()}
                className={cn(menuItemClass, signOutLoading && 'cursor-wait opacity-60')}
              >
                <LogOut size={16} className="shrink-0 text-muted-foreground" aria-hidden />
                退出登录
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setPanel('root')}
                className="flex w-full items-center gap-2 border-b border-border px-3 py-2 text-left text-xs text-muted-foreground hover:bg-muted/60"
              >
                <ChevronLeft size={14} aria-hidden />
                语言
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => setLocaleAndStore('zh')}
                className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-muted"
              >
                简体中文
                {locale === 'zh' ? (
                  <span className="text-xs text-primary">当前</span>
                ) : null}
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => setLocaleAndStore('en')}
                className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-muted"
              >
                English
                {locale === 'en' ? (
                  <span className="text-xs text-primary">Active</span>
                ) : null}
              </button>
            </>
          )}
        </div>
      ) : null}
      {signOutOverlay}
    </div>
  );
}
