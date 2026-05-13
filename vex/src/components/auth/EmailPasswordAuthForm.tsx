'use client';

/**
 * Supabase 邮箱 + 密码登录 / 注册（需在 Dashboard → Authentication → Providers 启用 Email）。
 */

import type {AuthError} from '@supabase/supabase-js';
import {Loader2} from 'lucide-react';
import {useRouter} from 'next/navigation';
import {useCallback, useState, type FormEvent} from 'react';

import {Button} from '@/components/ui/button';
import {MAGIC_REGISTER_VERIFICATION_CODE} from '@/lib/auth/magic-register';
import {
  assertSignedInMatchesPublicRoleChoice,
  persistPublicAccountRoleChoice,
  signOutAfterFailedRoleCheck,
  type PublicAccountAppRole,
} from '@/lib/auth/public-account-role';
import {getSupabaseBrowserClient} from '@/lib/supabase/client';

type Mode = 'signin' | 'signup';

function formatSignInError(err: AuthError): string {
  switch (err.code) {
    case 'email_not_confirmed':
      return '请先查收邮件并点击确认链接完成验证，再使用密码登录。';
    case 'invalid_credentials':
      return '邮箱或密码不正确。若刚注册，请先完成邮箱验证后再登录。';
    default:
      return err.message;
  }
}

type Props = {
  nextPath?: string;
  onSuccess?: () => void;
};

export function EmailPasswordAuthForm({nextPath = '/dashboard', onSuccess}: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('signin');
  const [accountAppRole, setAccountAppRole] = useState<PublicAccountAppRole>('developer');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [signUpVerificationCode, setSignUpVerificationCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const resetMessages = useCallback(() => {
    setError(null);
    setInfo(null);
  }, []);

  const switchMode = useCallback(
    (next: Mode) => {
      setMode(next);
      resetMessages();
      setConfirm('');
      setSignUpVerificationCode('');
    },
    [resetMessages],
  );

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    resetMessages();
    const trimmed = email.trim();
    if (!trimmed || !password) {
      setError('请填写邮箱与密码');
      return;
    }
    if (mode === 'signup' && password !== confirm) {
      setError('两次输入的密码不一致');
      return;
    }
    if (password.length < 6) {
      setError('密码至少 6 位');
      return;
    }

    const codeTrim = signUpVerificationCode.trim();
    if (mode === 'signup' && codeTrim !== '' && codeTrim !== MAGIC_REGISTER_VERIFICATION_CODE) {
      setError('验证码不正确；测试注册请填写万能验证码，或留空走普通注册（需邮箱验证）');
      return;
    }

    setLoading(true);
    try {
      persistPublicAccountRoleChoice(accountAppRole);
      const supabase = getSupabaseBrowserClient();
      const origin = window.location.origin;
      const nextEnc = encodeURIComponent(nextPath);
      const emailRedirectTo = `${origin}/auth/callback?next=${nextEnc}`;

      if (mode === 'signin') {
        const {error: signErr} = await supabase.auth.signInWithPassword({
          email: trimmed,
          password,
        });
        if (signErr) {
          setError(formatSignInError(signErr));
          return;
        }
        const roleCheck = await assertSignedInMatchesPublicRoleChoice(accountAppRole);
        if (!roleCheck.ok) {
          await signOutAfterFailedRoleCheck();
          setError(roleCheck.message);
          return;
        }
        onSuccess?.();
        router.push(nextPath);
        router.refresh();
        return;
      }

      if (codeTrim === MAGIC_REGISTER_VERIFICATION_CODE) {
        const res = await fetch('/api/auth/register-test', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            email: trimmed,
            password,
            verificationCode: codeTrim,
            appRole: accountAppRole,
          }),
        });
        const payload = (await res.json().catch(() => ({}))) as {ok?: boolean; error?: string};
        if (!res.ok || !payload.ok) {
          setError(payload.error ?? '测试注册失败');
          return;
        }
        const {error: signErr} = await supabase.auth.signInWithPassword({
          email: trimmed,
          password,
        });
        if (signErr) {
          setError(
            signErr.code === 'email_not_confirmed'
              ? '账号已创建但登录异常，请稍后重试或联系管理员'
              : formatSignInError(signErr),
          );
          return;
        }
        const roleCheck = await assertSignedInMatchesPublicRoleChoice(accountAppRole);
        if (!roleCheck.ok) {
          await signOutAfterFailedRoleCheck();
          setError(roleCheck.message);
          return;
        }
        onSuccess?.();
        router.push(nextPath);
        router.refresh();
        return;
      }

      const {data, error: signUpErr} = await supabase.auth.signUp({
        email: trimmed,
        password,
        options: {
          emailRedirectTo,
          data: {openworld_app_role: accountAppRole},
        },
      });
      if (signUpErr) {
        if (
          signUpErr.code === 'user_already_exists' ||
          /already\s*registered|already\s*been\s*registered|User already registered/i.test(signUpErr.message ?? '')
        ) {
          setMode('signin');
          setConfirm('');
          setSignUpVerificationCode('');
          setError(null);
          setInfo('该邮箱已注册，请使用密码登录。');
          return;
        }
        setError(signUpErr.message);
        return;
      }
      if (data.session) {
        const roleCheck = await assertSignedInMatchesPublicRoleChoice(accountAppRole);
        if (!roleCheck.ok) {
          await signOutAfterFailedRoleCheck();
          setError(roleCheck.message);
          return;
        }
        onSuccess?.();
        router.push(nextPath);
        router.refresh();
        return;
      }

      let postSignErr: AuthError | null = null;
      if (data.user) {
        const {data: signInData, error: relogErr} = await supabase.auth.signInWithPassword({
          email: trimmed,
          password,
        });
        if (!relogErr && signInData.session) {
          const roleCheck = await assertSignedInMatchesPublicRoleChoice(accountAppRole);
          if (!roleCheck.ok) {
            await signOutAfterFailedRoleCheck();
            setError(roleCheck.message);
            return;
          }
          onSuccess?.();
          router.push(nextPath);
          router.refresh();
          return;
        }
        postSignErr = relogErr;
      }

      setMode('signin');
      setConfirm('');
      setSignUpVerificationCode('');
      setError(null);
      if (postSignErr?.code === 'email_not_confirmed') {
        setInfo('注册成功，已切换到登录。请先查收邮件并点击确认链接，验证完成后再输入密码登录。');
        return;
      }
      if (postSignErr) {
        setError(formatSignInError(postSignErr));
        return;
      }
      setInfo('注册成功，已切换到登录。请使用下方「邮箱登录」。');
    } catch (err) {
      setError(err instanceof Error ? err.message : '请求失败');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={(ev) => void handleSubmit(ev)} className="space-y-4">
      <div className="space-y-2">
        <span className="text-xs font-medium text-muted-foreground">账号身份（每个邮箱仅一种）</span>
        <div className="flex rounded-lg border border-border p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setAccountAppRole('requester')}
            className={`flex-1 rounded-md py-2 transition-colors ${
              accountAppRole === 'requester'
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            需求方
          </button>
          <button
            type="button"
            onClick={() => setAccountAppRole('developer')}
            className={`flex-1 rounded-md py-2 transition-colors ${
              accountAppRole === 'developer'
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            开发者
          </button>
        </div>
        <p className="text-[10px] leading-relaxed text-muted-foreground">
          注册时即绑定身份。登录时请选择与该邮箱一致的身份，否则无法进入。
        </p>
      </div>

      <div className="space-y-2">
        <label htmlFor="auth-email" className="text-xs font-medium text-muted-foreground">
          邮箱
        </label>
        <input
          id="auth-email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(ev) => setEmail(ev.target.value)}
          className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none ring-offset-background transition-shadow focus-visible:ring-2 focus-visible:ring-ring"
          placeholder="you@example.com"
          disabled={loading}
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="auth-password" className="text-xs font-medium text-muted-foreground">
          密码
        </label>
        <input
          id="auth-password"
          name="password"
          type="password"
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          value={password}
          onChange={(ev) => setPassword(ev.target.value)}
          className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none ring-offset-background transition-shadow focus-visible:ring-2 focus-visible:ring-ring"
          placeholder="至少 6 位"
          disabled={loading}
        />
      </div>

      {mode === 'signup' ? (
        <div className="space-y-2">
          <label htmlFor="auth-signup-code" className="text-xs font-medium text-muted-foreground">
            验证码（可选）
          </label>
          <input
            id="auth-signup-code"
            name="signupVerificationCode"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={signUpVerificationCode}
            onChange={(ev) => setSignUpVerificationCode(ev.target.value)}
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none ring-offset-background transition-shadow focus-visible:ring-2 focus-visible:ring-ring"
            placeholder={`测试注册免邮箱验证：填 ${MAGIC_REGISTER_VERIFICATION_CODE}`}
            disabled={loading}
          />
          <p className="text-[10px] leading-relaxed text-muted-foreground">
            填写万能验证码并注册后，账号标记为<strong>测试账号</strong>，无需邮件确认；留空则走普通注册。
          </p>
        </div>
      ) : null}

      {mode === 'signup' ? (
        <div className="space-y-2">
          <label htmlFor="auth-confirm" className="text-xs font-medium text-muted-foreground">
            确认密码
          </label>
          <input
            id="auth-confirm"
            name="confirm"
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(ev) => setConfirm(ev.target.value)}
            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none ring-offset-background transition-shadow focus-visible:ring-2 focus-visible:ring-ring"
            placeholder="再次输入密码"
            disabled={loading}
          />
        </div>
      ) : null}

      {error ? <p className="text-center text-xs text-destructive">{error}</p> : null}
      {info ? <p className="text-center text-xs leading-relaxed text-emerald-600 dark:text-emerald-400">{info}</p> : null}

      <Button type="submit" className="h-11 w-full rounded-xl text-sm font-semibold" disabled={loading}>
        {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {loading ? '处理中…' : mode === 'signin' ? '邮箱登录' : '注册账号'}
      </Button>

      <p className="text-center text-xs text-muted-foreground">
        {mode === 'signin' ? (
          <>
            Don&apos;t have an account?{' '}
            <button
              type="button"
              className="font-medium text-primary underline-offset-4 hover:underline"
              onClick={() => switchMode('signup')}
            >
              Sign up
            </button>
          </>
        ) : (
          <>
            Already have an account?{' '}
            <button
              type="button"
              className="font-medium text-primary underline-offset-4 hover:underline"
              onClick={() => switchMode('signin')}
            >
              Sign in
            </button>
          </>
        )}
      </p>
    </form>
  );
}
