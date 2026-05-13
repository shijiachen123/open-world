'use client';

import {ToastHost} from '@/components/notifications/ToastHost';
import {WagmiRainbowKitProvider} from '@/components/providers/WagmiProvider';
import {AdminShelfAgentProvider} from '@/context/AdminShelfAgentContext';
import {OpenWorldProvider} from '@/context/OpenWorldContext';

export function Providers({children}: {children: React.ReactNode}) {
  return (
    <WagmiRainbowKitProvider>
      <OpenWorldProvider>
        <AdminShelfAgentProvider>
          {children}
          <ToastHost />
        </AdminShelfAgentProvider>
      </OpenWorldProvider>
    </WagmiRainbowKitProvider>
  );
}
