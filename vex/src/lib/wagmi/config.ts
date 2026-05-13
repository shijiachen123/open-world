import {getDefaultConfig} from '@rainbow-me/rainbowkit';
import {mainnet, polygon} from 'wagmi/chains';

const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? '';

/**
 * wagmi + RainbowKit 共享配置（需在客户端模块中引用）。
 *
 * # 安装
 * npm install wagmi viem @rainbow-me/rainbowkit @tanstack/react-query
 *
 * RPC 默认使用各链公开入口；生产环境可通过 WalletConnect / 节点服务商配置优化。
 */
export const wagmiConfig = getDefaultConfig({
  appName: 'AI Agent Community',
  projectId: projectId.length > 0 ? projectId : 'MISSING_WALLETCONNECT_PROJECT_ID',
  chains: [mainnet, polygon],
  ssr: true,
});
