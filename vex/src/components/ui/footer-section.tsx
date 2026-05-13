'use client';

import {Facebook, Frame, Instagram, Linkedin, Youtube} from 'lucide-react';
import Link from 'next/link';
import {motion, useReducedMotion} from 'motion/react';
import {useMemo, type ComponentProps, type ReactNode} from 'react';

import {SettlementGateLink} from '@/components/settlement/SettlementGateLink';
import {useOpenWorld} from '@/context/OpenWorldContext';
import {useSupabaseSessionUser} from '@/hooks/useSupabaseSessionUser';
import {canAccessDevPortal} from '@/lib/auth/dev-portal-access';

export interface FooterLink {
  title: string;
  href: string;
  icon?: React.ComponentType<{className?: string}>;
}

export interface FooterSection {
  label: string;
  links: FooterLink[];
}

const footerSections: FooterSection[] = [
  {
    label: '探索',
    links: [
      {title: '任务大厅', href: '/quest-hub'},
      {title: '开发者中心', href: '/dev-center'},
      {title: '档案与任务（旧版）', href: '/dev-portal'},
    ],
  },
  {
    label: '社区',
    links: [
      {title: '我的订阅', href: '/user/subscriptions'},
      {title: '我的收藏', href: '/user/favorites'},
      {title: '通知', href: '/notifications'},
      {title: '结算与激励', href: '/settlement'},
    ],
  },
  {
    label: '关于',
    links: [{title: '首页', href: '/'}],
  },
  {
    label: '关注我们',
    links: [
      {title: 'Facebook', href: 'https://facebook.com', icon: Facebook},
      {title: 'Instagram', href: 'https://instagram.com', icon: Instagram},
      {title: 'Youtube', href: 'https://youtube.com', icon: Youtube},
      {title: 'LinkedIn', href: 'https://linkedin.com', icon: Linkedin},
    ],
  },
];

function FooterNavLink({link}: {link: FooterLink}) {
  const Icon = link.icon;
  const className =
    'text-muted-foreground hover:text-foreground inline-flex items-center transition-all duration-300';
  const inner = (
    <>
      {Icon ? <Icon className="me-1 size-4 shrink-0" aria-hidden /> : null}
      {link.title}
    </>
  );
  const external = link.href.startsWith('http');
  if (!external && link.href.startsWith('/')) {
    if (link.href === '/settlement') {
      return (
        <SettlementGateLink className={className}>
          {inner}
        </SettlementGateLink>
      );
    }
    return (
      <Link href={link.href} className={className}>
        {inner}
      </Link>
    );
  }
  return (
    <a
      href={link.href}
      className={className}
      {...(external ? {target: '_blank', rel: 'noopener noreferrer'} : {})}
    >
      {inner}
    </a>
  );
}

export function Footer() {
  const {role} = useOpenWorld();
  const {user: sessionUser} = useSupabaseSessionUser();
  const devPortalOk = canAccessDevPortal(role, Boolean(sessionUser));
  const footerSectionsVisible = useMemo(
    () =>
      footerSections.map((section) => ({
        ...section,
        links: section.links.filter((link) => {
          if (link.href === '/dev-portal' && !devPortalOk) return false;
          return true;
        }),
      })),
    [devPortalOk],
  );

  return (
    <footer className="relative mx-auto mt-8 flex w-full max-w-7xl flex-col items-center justify-center rounded-t-[1.75rem] bg-[radial-gradient(35%_128px_at_50%_0%,rgba(255,255,255,0.08),transparent)] px-6 py-12 md:rounded-t-[2rem] lg:py-16">

      <div className="grid w-full gap-8 xl:grid-cols-3 xl:gap-8">
        <AnimatedContainer className="space-y-4">
          <Frame className="size-8 text-foreground" aria-hidden />
          <p className="mt-8 text-sm text-muted-foreground md:mt-0">
            © {new Date().getFullYear()} OpenWorld · DeWorld / MagVerse. 保留所有权利。
          </p>
        </AnimatedContainer>

        <div className="mt-10 grid grid-cols-2 gap-8 md:grid-cols-4 xl:col-span-2 xl:mt-0">
          {footerSectionsVisible.map((section, index) => (
            <AnimatedContainer key={section.label} delay={0.1 + index * 0.1}>
              <div className="mb-10 md:mb-0">
                <h3 className="text-xs font-medium tracking-wide text-foreground">{section.label}</h3>
                <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                  {section.links.map((link) => (
                    <li key={link.title}>
                      <FooterNavLink link={link} />
                    </li>
                  ))}
                </ul>
              </div>
            </AnimatedContainer>
          ))}
        </div>
      </div>
    </footer>
  );
}

type ViewAnimationProps = {
  delay?: number;
  className?: ComponentProps<typeof motion.div>['className'];
  children: ReactNode;
};

function AnimatedContainer({className, delay = 0.1, children}: ViewAnimationProps) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{filter: 'blur(4px)', translateY: -8, opacity: 0}}
      whileInView={{filter: 'blur(0px)', translateY: 0, opacity: 1}}
      viewport={{once: true}}
      transition={{delay, duration: 0.8}}
      className={className}
    >
      {children}
    </motion.div>
  );
}
