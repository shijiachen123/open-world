'use client';

import {createContext, useContext, type ReactNode} from 'react';

export type AuthGateContextValue = {
  /** 打开登录弹窗，并设置登录成功后的跳转路径（会先经 `sanitizeAuthRedirectNext`） */
  openAuthModalWithNext: (nextPath: string) => void;
};

const AuthGateContext = createContext<AuthGateContextValue | null>(null);

export function AuthGateProvider({
  children,
  value,
}: {
  children: ReactNode;
  value: AuthGateContextValue;
}) {
  return <AuthGateContext.Provider value={value}>{children}</AuthGateContext.Provider>;
}

export function useAuthGate(): AuthGateContextValue | null {
  return useContext(AuthGateContext);
}
