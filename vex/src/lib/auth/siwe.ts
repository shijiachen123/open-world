import type {Address} from 'viem';
import {createSiweMessage} from 'viem/siwe';

export type BuildSiweMessageParams = {
  address: string;
  chainId: number;
  nonce: string;
  domain: string;
  uri: string;
};

/**
 * 构建 EIP-4361 SIWE 文本，供钱包 signMessage（使用 viem，不依赖 `siwe` / ethers）。
 */
export function buildSiweMessage(params: BuildSiweMessageParams): string {
  const issuedAt = new Date();
  const expirationTime = new Date(Date.now() + 10 * 60 * 1000);

  return createSiweMessage({
    address: params.address as Address,
    chainId: params.chainId,
    domain: params.domain,
    nonce: params.nonce,
    uri: params.uri,
    version: '1',
    statement: 'Sign in to AI Agent Community',
    issuedAt,
    expirationTime,
  });
}
