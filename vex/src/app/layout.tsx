import type {Metadata} from 'next';
import {Suspense} from 'react';
import {Roboto_Slab, Space_Grotesk} from 'next/font/google';
import AppLayout from '@/components/layout/AppLayout';
import {Providers} from './providers';
import './globals.css';

/** shadcn 预设 b6W0eo5QVX：body `roboto-slab`，标题 `space-grotesk` */
const robotoSlab = Roboto_Slab({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-roboto-slab',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-space-grotesk',
});

export const metadata: Metadata = {
  title: 'OpenWorld · DeWorld 人才社区与 AI Agent 孵化',
  description: '连接开发者与需求方，以人民币赏金托管与 PMF 验证衔接需求—开发—落地—复用全链路。',
  icons: {
    icon: [{url: '/avatars/logo.png', type: 'image/png'}],
    apple: [{url: '/avatars/logo.png', type: 'image/png'}],
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="zh-CN" className={`dark ${robotoSlab.variable} ${spaceGrotesk.variable}`}>
      <body className={`${robotoSlab.className} min-h-screen`}>
        {/* Providers：WagmiRainbowKitProvider（钱包）+ OpenWorld 上下文 */}
        <Providers>
          <Suspense fallback={null}>
            <AppLayout>{children}</AppLayout>
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
