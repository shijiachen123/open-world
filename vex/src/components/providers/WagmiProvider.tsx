'use client';

/**
 * 客户端 wagmi + TanStack Query + RainbowKit 根 Provider。
 * 须在应用根部包裹（见 `src/app/providers.tsx`）。
 */

/** 必须使用 exports 中的 `./styles.css`，不可直接 import `dist/index.css` */
import '@rainbow-me/rainbowkit/styles.css';

import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {RainbowKitProvider} from '@rainbow-me/rainbowkit';
import {type ReactNode, useState} from 'react';
import {WagmiProvider} from 'wagmi';

import {wagmiConfig} from '@/lib/wagmi/config';

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
      },
    },
  });
}

export function WagmiRainbowKitProvider({children}: {children: ReactNode}) {
  const [queryClient] = useState(makeQueryClient);

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider>{children}</RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
