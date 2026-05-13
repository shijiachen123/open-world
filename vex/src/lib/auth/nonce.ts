import {generateSiweNonce} from 'viem/siwe';

/**
 * 钱包 SIWE 用 nonce（符合 viem EIP-4361 校验：仅字母数字、至少 8 位）。
 * 存储在 httpOnly Cookie，禁止仅靠前端持久化。
 */
export function generateWalletNonce(): string {
  return generateSiweNonce();
}
