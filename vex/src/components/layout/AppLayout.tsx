'use client';

import {ChevronUp, Menu, Plus, X} from 'lucide-react';
import Link from 'next/link';
import {usePathname, useRouter, useSearchParams} from 'next/navigation';
import {useCallback, useEffect, useMemo, useState, type ReactNode} from 'react';
import {AuthModal} from '@/components/auth/AuthModal';
import {RouteChangeLoading} from '@/components/layout/RouteChangeLoading';
import {SettlementGateLink} from '@/components/settlement/SettlementGateLink';
import {NotificationDropdown} from '@/components/notifications/NotificationDropdown';
import {Footer} from '@/components/ui/footer-section';
import {useOpenWorld} from '@/context/OpenWorldContext';
import {AuthGateProvider} from '@/context/AuthGateContext';
import {canAccessDevPortal} from '@/lib/auth/dev-portal-access';
import {sanitizeAuthRedirectNext} from '@/lib/auth/safe-redirect';
import {ROLE_LABEL} from '@/lib/labels';
import {useSupabaseSessionUser} from '@/hooks/useSupabaseSessionUser';
import type {UserRole} from '@/types/openworld';
import UserMenu from './UserMenu';

/** 超过该滚动距离才显示「回到顶部」（挂在根布局，避免被页面内 transform 变成相对定位） */
const BACK_TO_TOP_AFTER = 160;

const nav: Array<{
  href: string;
  label: string;
  end?: boolean;
  adminOnly?: boolean;
  developerOnly?: boolean;
  /** 未登录点「结算」与 Log in 共用 `openAuthModalWithNext`，已登录则进 /settlement */
  settlementGate?: boolean;
}> = [
  {href: '/', label: '首页', end: true},
  {href: '/quest-hub', label: '任务大厅'},
  {href: '/dev-portal', label: '开发者中心', developerOnly: true},
  {href: '/settlement', label: '结算', settlementGate: true},
  {href: '/console', label: '控制台', adminOnly: true},
];

function navIsActive(pathname: string, href: string, end?: boolean): boolean {
  if (end || href === '/') return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function linkClass(pathname: string, href: string, end?: boolean): string {
  const active = navIsActive(pathname, href, end);
  return `text-sm font-medium tracking-wide transition-opacity ${
    active ? 'text-primary opacity-100' : 'text-muted-foreground hover:text-foreground'
  }`;
}

export default function AppLayout({children}: {children: ReactNode}) {
  const {role, setRole, canPublish} = useOpenWorld();
  const {user: sessionUser, loading: sessionLoading} = useSupabaseSessionUser();
  const router = useRouter();
  const [authOpen, setAuthOpen] = useState(false);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const pathname = usePathname() ?? '/';
  /** 同一路径仅 query 变化（如首页点「结算」→ `/?auth=required`）时也要触发下面与登录相关的 effect */
  const searchParams = useSearchParams();
  const authUrlKey = searchParams.toString();
  const pathBasedAuthNext = useMemo(() => sanitizeAuthRedirectNext(pathname), [pathname]);
  const [loginNextPath, setLoginNextPath] = useState(pathBasedAuthNext);
  const isConsole = pathname.startsWith('/console');
  const isHome = pathname === '/';
  /** 开发者中心：先隐藏全站顶栏（Logo / 主导航 / 账户区），子页可用页内返回链 */
  const hideSiteHeader = pathname === '/dev-center' || pathname.startsWith('/dev-center/');
  const navItems = nav.filter((item) => {
    if (item.adminOnly && role !== 'admin') return false;
    if (item.developerOnly && !canAccessDevPortal(role, Boolean(sessionUser))) return false;
    return true;
  });

  const isPublicBoundRole = role === 'requester' || role === 'developer';
  const footerRoleLocked = Boolean(sessionUser) && isPublicBoundRole;

  const footerRoleOptions = useMemo((): UserRole[] => {
    const base = (Object.keys(ROLE_LABEL) as UserRole[]).filter((r) => r !== 'admin');
    if (role === 'admin') return [...base, 'admin'];
    return base;
  }, [role]);

  const openAuthModalWithNext = useCallback((nextPath: string) => {
    setLoginNextPath(sanitizeAuthRedirectNext(nextPath));
    setAuthOpen(true);
  }, []);

  const authGateValue = useMemo(() => ({openAuthModalWithNext}), [openAuthModalWithNext]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('auth') === 'required') {
      setLoginNextPath(sanitizeAuthRedirectNext(sp.get('next')));
    } else {
      setLoginNextPath(pathBasedAuthNext);
    }
  }, [pathname, pathBasedAuthNext, authUrlKey]);

  /** 受保护页未登录 → 首页 `?auth=required&next=`：自动打开登录弹窗 */
  useEffect(() => {
    if (sessionLoading) return;
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('auth') !== 'required' || sessionUser) return;
    setAuthOpen(true);
  }, [sessionLoading, sessionUser, pathname, authUrlKey]);

  /** 登录成功后跳回 `next` 并去掉 query */
  useEffect(() => {
    if (sessionLoading || !sessionUser) return;
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('auth') !== 'required') return;
    const next = sanitizeAuthRedirectNext(sp.get('next'));
    setAuthOpen(false);
    router.replace(next);
  }, [sessionUser, sessionLoading, router, authUrlKey]);

  useEffect(() => {
    if (hideSiteHeader) setOpen(false);
  }, [hideSiteHeader]);

  useEffect(() => {
    if (!isHome) setShowBackToTop(false);
  }, [isHome]);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 8);
      setShowBackToTop(isHome && y > BACK_TO_TOP_AFTER);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
  }, [isHome]);

  if (isConsole) {
    return (
      <div className="min-h-screen overflow-x-hidden bg-background font-sans text-foreground antialiased">
        <RouteChangeLoading />
        {children}
      </div>
    );
  }

  return (
    <AuthGateProvider value={authGateValue}>
    <div className="min-h-screen overflow-x-hidden bg-background font-sans text-foreground antialiased">
      <RouteChangeLoading />
      {!isHome ? (
        <div className="page-ambient-glow-root" aria-hidden>
          <div className="page-ambient-glow page-ambient-glow--tl" />
          <div className="page-ambient-glow page-ambient-glow--br" />
        </div>
      ) : null}
      {!hideSiteHeader ? (
      <header
        className={`fixed top-0 left-0 right-0 z-[99] w-full will-change-transform [transform:translate3d(0,0,0)] [transition:transform_0.28s,background-color_0.3s,backdrop-filter_0.3s] ${
          scrolled
            ? 'bg-background/25 backdrop-blur-xl backdrop-saturate-150 [-webkit-backdrop-filter:blur(24px)_saturate(1.5)]'
            : 'bg-transparent [backdrop-filter:none] [-webkit-backdrop-filter:none]'
        }`}
      >
        <div className="mx-auto flex h-[74px] max-w-7xl items-center justify-between gap-4 px-4 md:px-8">
          <button
            type="button"
            className="rounded-lg p-2 md:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-label="菜单"
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>

          <Link href="/" className="shrink-0 text-left outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring">
            <div className="text-lg font-semibold tracking-tight text-foreground">OpenWorld</div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              DeWorld · MagVerse
            </div>
          </Link>

          <nav className="hidden flex-1 flex-wrap items-center justify-center gap-6 md:flex lg:gap-8">
            {navItems.map((item) =>
              item.settlementGate ? (
                <SettlementGateLink
                  key={item.href}
                  className={linkClass(pathname, item.href, item.end)}
                >
                  {item.label}
                </SettlementGateLink>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  className={linkClass(pathname, item.href, item.end)}
                >
                  {item.label}
                </Link>
              ),
            )}
          </nav>

          <div className="flex items-center gap-2 md:gap-3">
            {canPublish ? (
              <Link
                href="/quest-hub?publish=1"
                className="hidden items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 md:inline-flex"
              >
                <Plus className="size-4" aria-hidden />
                发布任务
              </Link>
            ) : null}
            {sessionUser ? <NotificationDropdown /> : null}
            {sessionUser ? (
              <UserMenu sessionUser={sessionUser} />
            ) : (
              <button
                type="button"
                onClick={() => openAuthModalWithNext(pathBasedAuthNext)}
                aria-busy={sessionLoading}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                Log in
                {sessionLoading ? (
                  <span
                    className="inline-block size-3.5 shrink-0 animate-spin rounded-full border-2 border-muted-foreground/35 border-t-foreground"
                    aria-hidden
                  />
                ) : null}
              </button>
            )}
          </div>
        </div>

        {open ? (
          <nav className="flex flex-col gap-1 border-t border-border px-4 py-3 md:hidden">
            {canPublish ? (
              <Link
                href="/quest-hub?publish=1"
                onClick={() => setOpen(false)}
                className="flex items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-primary-foreground"
              >
                <Plus className="size-4" aria-hidden />
                发布任务
              </Link>
            ) : null}
            {navItems.map((item) =>
              item.settlementGate ? (
                <SettlementGateLink
                  key={item.href}
                  onClick={() => setOpen(false)}
                  className={`rounded-lg px-3 py-2 text-sm text-foreground ${
                    navIsActive(pathname, item.href, item.end) ? 'bg-muted' : 'hover:bg-muted/60'
                  }`}
                >
                  {item.label}
                </SettlementGateLink>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`rounded-lg px-3 py-2 text-sm text-foreground ${
                    navIsActive(pathname, item.href, item.end) ? 'bg-muted' : 'hover:bg-muted/60'
                  }`}
                >
                  {item.label}
                </Link>
              ),
            )}
            {!sessionUser ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  openAuthModalWithNext(pathBasedAuthNext);
                }}
                aria-busy={sessionLoading}
                className="mt-1 inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-center text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
              >
                Log in
                {sessionLoading ? (
                  <span
                    className="inline-block size-3.5 shrink-0 animate-spin rounded-full border-2 border-muted-foreground/35 border-t-foreground"
                    aria-hidden
                  />
                ) : null}
              </button>
            ) : null}
          </nav>
        ) : null}
      </header>
      ) : null}

      <div className={isHome ? undefined : 'relative z-[2]'}>
        <main
          className={`mx-auto max-w-7xl px-4 pb-8 md:px-6 lg:px-16 ${isHome || hideSiteHeader ? 'pt-0' : 'pt-[74px]'}`}
        >
          {children}
        </main>

        <div>
          <Footer />
          <div className="mx-auto max-w-7xl px-4 py-6 text-center text-xs text-muted-foreground md:px-6 lg:px-16">
            <p className="text-muted-foreground/90">
              OpenWorld V1.0 · 人才社区与 AI Agent 孵化层 · 规范引用 MagVerse / DeWorld 生态文档
            </p>
            <div className="mx-auto mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] text-muted-foreground/80">
              <span>身份</span>
              {footerRoleLocked ? (
                <span className="rounded-md border border-border/60 bg-secondary/80 px-2 py-1 text-[11px] text-foreground">
                  当前：{ROLE_LABEL[role]}
                </span>
              ) : (
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="rounded-md border border-border/60 bg-secondary px-2 py-1 text-[11px] text-foreground outline-none hover:border-border"
                  aria-label="身份切换"
                >
                  {footerRoleOptions.map((r) => (
                    <option key={r} value={r} className="bg-card">
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </div>
      </div>

      {showBackToTop ? (
        <button
          type="button"
          aria-label="回到顶部"
          onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})}
          className="fixed bottom-6 right-6 z-40 flex size-11 items-center justify-center rounded-full border border-border bg-card/90 text-foreground shadow-lg backdrop-blur-md transition hover:bg-accent md:bottom-8 md:right-8"
        >
          <ChevronUp size={20} strokeWidth={2} />
        </button>
      ) : null}

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        nextPath={loginNextPath}
      />
    </div>
    </AuthGateProvider>
  );
}
