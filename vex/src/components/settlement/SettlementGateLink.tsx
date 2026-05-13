'use client';

import Link from 'next/link';
import type {ComponentProps, MouseEvent} from 'react';

import {useAuthGate} from '@/context/AuthGateContext';
import {useSupabaseSessionUser} from '@/hooks/useSupabaseSessionUser';
import {cn} from '@/lib/utils';

const SETTLEMENT_PATH = '/settlement';

/** 无 Provider 时的回退（例如控制台壳层）：仍用 query 触发首页登录逻辑 */
export function settlementAuthRequiredHref(): string {
  const sp = new URLSearchParams();
  sp.set('auth', 'required');
  sp.set('next', SETTLEMENT_PATH);
  return `/?${sp.toString()}`;
}

export type SettlementGateLinkProps = Omit<ComponentProps<typeof Link>, 'href'>;

export function SettlementGateLink({
  className,
  children,
  onClick,
  ...linkRest
}: SettlementGateLinkProps) {
  const {user} = useSupabaseSessionUser();
  const auth = useAuthGate();

  if (user) {
    return (
      <Link href={SETTLEMENT_PATH} className={className} onClick={onClick} {...linkRest}>
        {children}
      </Link>
    );
  }

  if (auth) {
    const guestClass = cn(
      'cursor-pointer border-0 bg-transparent p-0 font-inherit text-inherit underline-offset-4',
      className,
    );
    const handleGuestClick = (e: MouseEvent<HTMLButtonElement>) => {
      auth.openAuthModalWithNext(SETTLEMENT_PATH);
      onClick?.(e as unknown as Parameters<NonNullable<typeof onClick>>[0]);
    };
    return (
      <button type="button" className={guestClass} onClick={handleGuestClick}>
        {children}
      </button>
    );
  }

  return (
    <Link
      href={settlementAuthRequiredHref()}
      className={className}
      onClick={onClick}
      {...linkRest}
    >
      {children}
    </Link>
  );
}
