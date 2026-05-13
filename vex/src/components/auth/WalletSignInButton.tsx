'use client';

/**
 * RainbowKit 连接 + SIWE 签名登录。
 */

import {useConnectModal} from '@rainbow-me/rainbowkit';
import {Loader2} from 'lucide-react';
import {useRouter} from 'next/navigation';
import {useCallback, useEffect, useRef, useState} from 'react';
import {useAccount, useChainId, useDisconnect, useSignMessage} from 'wagmi';

import {buildSiweMessage} from '@/lib/auth/siwe';
import {getSupabaseBrowserClient} from '@/lib/supabase/client';

type Phase = 'idle' | 'signing' | 'verifying' | 'success' | 'error';

function shorten(addr: string) {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

type Props = {
  nextPath?: string;
  /** 登录成功瞬间回调（例如关闭弹窗） */
  onLoggedIn?: () => void;
  /** 为 true 时阻止登录弹窗因点击遮罩 / Esc 关闭（RainbowKit 连接中或签名验证中） */
  onBlockAuthDismiss?: (blocked: boolean) => void;
};

export function WalletSignInButton({
  nextPath = '/dashboard',
  onLoggedIn,
  onBlockAuthDismiss,
}: Props) {
  const router = useRouter();
  const {address, isConnected} = useAccount();
  const chainId = useChainId();
  const {signMessageAsync} = useSignMessage();
  const {disconnect} = useDisconnect();
  const {openConnectModal, connectModalOpen} = useConnectModal();

  const [phase, setPhase] = useState<Phase>('idle');
  const [errorText, setErrorText] = useState<string | null>(null);

  const connectIntentRef = useRef(false);
  const wasConnectedRef = useRef(false);
  const autoSignInFlightRef = useRef(false);
  const prevConnectModalOpenRef = useRef(false);

  useEffect(() => {
    if (isConnected) {
      wasConnectedRef.current = true;
      return;
    }
    if (wasConnectedRef.current) {
      wasConnectedRef.current = false;
      setPhase('idle');
      setErrorText(null);
      connectIntentRef.current = false;
      autoSignInFlightRef.current = false;
    }
  }, [isConnected]);

  useEffect(() => {
    const wasOpen = prevConnectModalOpenRef.current;
    prevConnectModalOpenRef.current = connectModalOpen;
    if (!(wasOpen && !connectModalOpen)) return;
    const t = window.setTimeout(() => {
      if (!isConnected) {
        connectIntentRef.current = false;
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [connectModalOpen, isConnected]);

  useEffect(() => {
    if (phase !== 'success') return;
    const t = window.setTimeout(() => {
      router.push(nextPath);
      router.refresh();
    }, 900);
    return () => window.clearTimeout(t);
  }, [phase, nextPath, router]);

  const handleSignIn = useCallback(async () => {
    if (!address || !chainId) return;
    setPhase('signing');
    setErrorText(null);
    try {
      const nonceRes = await fetch('/api/auth/wallet/nonce', {
        method: 'GET',
        credentials: 'same-origin',
      });
      const nonceJson: unknown = await nonceRes.json();
      const nonce =
        nonceJson &&
        typeof nonceJson === 'object' &&
        'data' in nonceJson &&
        nonceJson.data &&
        typeof nonceJson.data === 'object' &&
        'nonce' in nonceJson.data &&
        typeof (nonceJson.data as {nonce: unknown}).nonce === 'string'
          ? (nonceJson.data as {nonce: string}).nonce
          : null;

      if (!nonce || !nonceRes.ok) {
        throw new Error('获取登录随机数失败');
      }

      const siweMessage = buildSiweMessage({
        address,
        chainId,
        nonce,
        domain: window.location.host,
        uri: window.location.origin,
      });

      const signature = await signMessageAsync({message: siweMessage});

      setPhase('verifying');
      const verifyRes = await fetch('/api/auth/wallet/verify', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({message: siweMessage, signature}),
      });

      const verifyJson: unknown = await verifyRes.json().catch(() => null);

      if (!verifyRes.ok) {
        const msg =
          verifyJson &&
          typeof verifyJson === 'object' &&
          'error' in verifyJson &&
          verifyJson.error &&
          typeof verifyJson.error === 'object' &&
          'message' in verifyJson.error &&
          typeof (verifyJson.error as {message: unknown}).message === 'string'
            ? (verifyJson.error as {message: string}).message
            : '签名验证失败';
        throw new Error(msg);
      }

      let sessionOk = false;
      if (verifyJson && typeof verifyJson === 'object' && 'data' in verifyJson) {
        const raw = (verifyJson as {data: unknown}).data;
        if (
          raw &&
          typeof raw === 'object' &&
          'access_token' in raw &&
          'refresh_token' in raw &&
          typeof (raw as {access_token: unknown}).access_token === 'string' &&
          typeof (raw as {refresh_token: unknown}).refresh_token === 'string'
        ) {
          const supabase = getSupabaseBrowserClient();
          const {error: setErr} = await supabase.auth.setSession({
            access_token: (raw as {access_token: string}).access_token,
            refresh_token: (raw as {refresh_token: string}).refresh_token,
          });
          if (setErr) {
            throw new Error(setErr.message || '无法同步登录状态');
          }
          sessionOk = true;
          router.refresh();
        }
      }

      if (!sessionOk) {
        throw new Error('登录响应无效');
      }

      onLoggedIn?.();
      setPhase('success');
    } catch (e) {
      setPhase('error');
      setErrorText(e instanceof Error ? e.message : '登录失败');
    }
  }, [address, chainId, onLoggedIn, router, signMessageAsync]);

  useEffect(() => {
    if (!isConnected || !address || !connectIntentRef.current) return;
    if (autoSignInFlightRef.current) return;
    autoSignInFlightRef.current = true;
    connectIntentRef.current = false;
    void (async () => {
      try {
        await handleSignIn();
      } finally {
        autoSignInFlightRef.current = false;
      }
    })();
  }, [isConnected, address, handleSignIn]);

  useEffect(() => {
    const blocked =
      connectModalOpen || phase === 'signing' || phase === 'verifying';
    onBlockAuthDismiss?.(blocked);
    return () => onBlockAuthDismiss?.(false);
  }, [connectModalOpen, phase, onBlockAuthDismiss]);

  if (phase === 'success') {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500/15 px-4 py-3 text-sm text-emerald-600 dark:text-emerald-400">
        ✓ 登录成功
      </div>
    );
  }

  const isBusy = phase === 'signing' || phase === 'verifying';
  const disablePrimary = connectModalOpen || isBusy;

  const startWalletLogin = () => {
    if (!isConnected || !address) {
      connectIntentRef.current = true;
      openConnectModal?.();
      return;
    }
    void handleSignIn();
  };

  if (isBusy) {
    return (
      <div className="space-y-3">
        <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-secondary px-4 py-3 text-sm font-semibold text-secondary-foreground">
          <Loader2 className="size-4 animate-spin shrink-0" aria-hidden />
          {phase === 'signing' ? '请在钱包中签名…' : '验证登录中…'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {isConnected && address ? (
        <div className="rounded-lg bg-muted/50 px-3 py-2 text-center font-mono text-xs text-muted-foreground">
          {shorten(address)}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          role="button"
          aria-label="使用加密钱包登录"
          disabled={disablePrimary}
          onClick={startWalletLogin}
          className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:pointer-events-none disabled:opacity-50"
        >
          钱包登录
        </button>
        {isConnected ? (
          <button
            type="button"
            disabled={disablePrimary}
            onClick={() => disconnect()}
            className="rounded-xl border border-border px-4 py-3 text-sm text-muted-foreground hover:bg-muted disabled:opacity-50"
          >
            断开
          </button>
        ) : null}
      </div>
      {phase === 'error' && errorText ? (
        <div className="space-y-2">
          <p className="text-center text-xs text-destructive">{errorText}</p>
          <button
            type="button"
            onClick={() => {
              setPhase('idle');
              setErrorText(null);
            }}
            className="w-full rounded-lg py-2 text-xs font-medium text-primary underline-offset-2 hover:underline"
          >
            重试
          </button>
        </div>
      ) : null}
    </div>
  );
}
