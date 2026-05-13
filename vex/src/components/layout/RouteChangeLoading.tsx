'use client';

import {motion} from 'framer-motion';
import {usePathname} from 'next/navigation';
import {useEffect, useRef, useState} from 'react';

/** 顶栏进度条至少展示这么久，避免路由极快时「一闪没有」 */
const MIN_VISIBLE_MS = 320;
/** 若导航被中间件/网络卡住导致 pathname 不变，强制收起 overlay，避免无限 loading */
const ARM_SAFETY_CLEAR_MS = 8000;

/**
 * 站内路由切换时顶部条 + 轻遮罩。
 * 仅用 pathname 结束 loading（不用 useSearchParams，避免 Suspense + fallback=null 整段被卸掉导致条消失）。
 * 同路径仅 query/hash 变化时不 arm（与发布弹窗等同页 query 共存）。
 */
export function RouteChangeLoading() {
  const pathname = usePathname() ?? '/';
  const [pending, setPending] = useState(false);
  const armedAtRef = useRef<number | null>(null);
  /** 浏览器 setTimeout 返回 number，与 Node 的 Timeout 类型不同 */
  const armSafetyTimerRef = useRef<number | null>(null);

  const clearArmSafety = () => {
    if (armSafetyTimerRef.current != null) {
      window.clearTimeout(armSafetyTimerRef.current);
      armSafetyTimerRef.current = null;
    }
  };

  useEffect(() => {
    clearArmSafety();
    const armedAt = armedAtRef.current;
    const wait =
      armedAt != null ? Math.max(0, MIN_VISIBLE_MS - (Date.now() - armedAt)) : 0;
    const id = window.setTimeout(() => setPending(false), wait);
    return () => {
      window.clearTimeout(id);
    };
  }, [pathname]);

  useEffect(() => {
    const arm = () => {
      armedAtRef.current = Date.now();
      setPending(true);
      clearArmSafety();
      armSafetyTimerRef.current = window.setTimeout(() => {
        armSafetyTimerRef.current = null;
        armedAtRef.current = null;
        setPending(false);
      }, ARM_SAFETY_CLEAR_MS);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const t = e.target as HTMLElement | null;
      const a = t?.closest?.('a[href]');
      if (!a || !(a instanceof HTMLAnchorElement)) return;
      if (a.target === '_blank' || a.download) return;
      const raw = a.getAttribute('href');
      if (!raw || raw.startsWith('#') || raw.startsWith('mailto:') || raw.startsWith('tel:')) return;

      let url: URL;
      try {
        url = new URL(raw, window.location.href);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;

      const cur = new URL(window.location.href);
      if (url.pathname === cur.pathname && url.search === cur.search) return;

      /** 仅 query/hash 变化、路径不变：不展示路由 loading */
      if (url.pathname === cur.pathname) return;

      arm();
    };

    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      clearArmSafety();
    };
  }, []);

  useEffect(() => {
    const clear = () => {
      clearArmSafety();
      setPending(false);
    };
    window.addEventListener('popstate', clear);
    return () => window.removeEventListener('popstate', clear);
  }, []);

  if (!pending) return null;

  return (
    <>
      <div
        className="pointer-events-none fixed inset-0 z-[150] bg-background/25"
        aria-hidden
      />
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-[200] h-1.5 overflow-hidden bg-white/15"
        role="progressbar"
        aria-busy
        aria-label="页面切换中"
      >
        <motion.div
          className="absolute top-0 h-full w-[38%] rounded-r-full bg-white shadow-[0_0_12px_rgba(255,255,255,0.45)]"
          initial={{left: '-38%'}}
          animate={{left: ['-38%', '102%']}}
          transition={{duration: 0.95, repeat: Infinity, ease: 'linear'}}
        />
      </div>
    </>
  );
}
