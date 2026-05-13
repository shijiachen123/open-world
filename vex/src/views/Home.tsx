'use client';

import {ArrowRight} from 'lucide-react';
import Link from 'next/link';
import {useCallback, useEffect, useRef, useState} from 'react';
import AnimatedHeading from '../components/AnimatedHeading';
import FadeIn from '../components/FadeIn';
import {PromptInputBox} from '@/components/ui/ai-prompt-box';
import HomeProjectShowcase from '../components/HomeProjectShowcase';
import {useOpenWorld} from '@/context/OpenWorldContext';
import {useSupabaseSessionUser} from '@/hooks/useSupabaseSessionUser';
import {canAccessDevPortal} from '@/lib/auth/dev-portal-access';

const HERO_PROMPT_PLACEHOLDER = '描述需求、赏金托管、PMF 验证或 AI Agent 想法…';

export default function Home() {
  const {role} = useOpenWorld();
  const {user: sessionUser} = useSupabaseSessionUser();
  const showDevPortalCta = canAccessDevPortal(role, Boolean(sessionUser));
  const [typewriterPlaceholder, setTypewriterPlaceholder] = useState('');
  const [pauseTypewriter, setPauseTypewriter] = useState(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pauseRef = useRef(false);

  const onPromptEditingChange = useCallback((editing: boolean) => {
    pauseRef.current = editing;
    setPauseTypewriter(editing);
    if (editing) {
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
      setTypewriterPlaceholder(HERO_PROMPT_PLACEHOLDER);
    }
  }, []);

  useEffect(() => {
    if (pauseTypewriter) return;

    const full = HERO_PROMPT_PLACEHOLDER;
    let cancelled = false;
    const t = (fn: () => void, ms: number) => {
      const id = setTimeout(() => {
        timersRef.current = timersRef.current.filter((x) => x !== id);
        if (!cancelled && !pauseRef.current) fn();
      }, ms);
      timersRef.current.push(id);
    };

    const startTyping = () => {
      if (cancelled || pauseRef.current) return;
      setTypewriterPlaceholder('');
      let i = 0;
      const typeNext = () => {
        if (cancelled || pauseRef.current) return;
        i += 1;
        setTypewriterPlaceholder(full.slice(0, i));
        if (i < full.length) {
          t(typeNext, 48);
        } else {
          t(startErasing, 2600);
        }
      };
      t(typeNext, 400);
    };

    const startErasing = () => {
      if (cancelled || pauseRef.current) return;
      let j = full.length;
      const eraseNext = () => {
        if (cancelled || pauseRef.current) return;
        j -= 1;
        setTypewriterPlaceholder(full.slice(0, Math.max(0, j)));
        if (j > 0) {
          t(eraseNext, 18);
        } else {
          t(startTyping, 900);
        }
      };
      t(eraseNext, 0);
    };

    startTyping();

    return () => {
      cancelled = true;
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, [pauseTypewriter]);

  return (
    <div>
      {/* 全宽 breakout；首页 main 无顶距，Hero 从视口顶端铺满，视频在透明导航下延伸；内层 pt 避让点击区域 */}
      <section className="relative mb-0 ml-[calc(50%-50vw)] flex min-h-[100svh] w-screen max-w-[100vw] flex-col overflow-hidden rounded-none bg-black">
        <video
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 h-full w-full object-cover opacity-50"
          poster="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260423_084718_72a17915-4964-4059-afcd-22d59399b72e.jpg"
        >
          <source
            src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260423_084718_72a17915-4964-4059-afcd-22d59399b72e.mp4"
            type="video/mp4"
          />
        </video>
        <div className="overlay-vignette absolute inset-0 bg-black/40" />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-32 bg-gradient-to-t from-black/50 to-transparent"
          aria-hidden
        />
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pb-20 pt-[74px] text-center md:px-10">
          <AnimatedHeading
            text={`OpenWorld
去中心化 AI 任务与孵化`}
            className="vex-h1 mb-6"
            lineClasses={['', 'italic text-foreground']}
            delay={100}
            charDelay={22}
          />
          <FadeIn delay={500} duration={900} className="mb-10 w-full max-w-3xl px-0">
            <PromptInputBox
              placeholder={typewriterPlaceholder}
              onEditingChange={onPromptEditingChange}
              onSend={(message, files) => {
                void message;
                void files;
              }}
            />
          </FadeIn>
          <FadeIn delay={800} duration={900} className="flex flex-wrap justify-center gap-3">
            <Link href="/quest-hub" className="vex-btn-primary inline-flex items-center gap-2">
              进入任务大厅
              <ArrowRight size={18} />
            </Link>
            {showDevPortalCta ? (
              <Link href="/dev-portal" className="liquid-glass vex-btn-secondary">
                开发者中心
              </Link>
            ) : null}
          </FadeIn>
        </div>
      </section>

      {/* 全宽渐变带：用 transform 上移（避免负 margin 被合并/裁剪不生效），负 margin-bottom 抵消文档流占位 */}
      <div className="relative z-10 ml-[calc(50%-50vw)] w-screen max-w-[100vw] pb-12">
        <div className="mx-auto my-0 w-full max-w-[1410px] -translate-y-[9rem] -mb-[9rem] overflow-hidden rounded-[24px] bg-black/75 px-4 md:-translate-y-[11rem] md:-mb-[11rem] md:px-8">
          <div className="relative z-20 w-full rounded-t-[1.75rem] bg-black px-4 pt-7 pb-10 md:rounded-t-[2.25rem] md:px-8 md:pb-14 md:pt-9">
            <HomeProjectShowcase />
          </div>
        </div>
      </div>
    </div>
  );
}
