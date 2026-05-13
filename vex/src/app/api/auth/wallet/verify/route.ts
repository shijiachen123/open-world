import {createServerClient} from '@supabase/ssr';
import {getAddress, verifyMessage} from 'viem';
import {parseSiweMessage} from 'viem/siwe';
import {NextResponse} from 'next/server';
import {z} from 'zod';

import {checkWalletVerifyRateLimit} from '@/lib/auth/wallet-verify-rate-limit';
import {WALLET_NONCE_COOKIE_NAME} from '@/lib/auth/wallet-nonce-cookie';
import {createSupabaseAdminClient} from '@/lib/supabase/admin';

const bodySchema = z.object({
  message: z.string().min(1),
  signature: z.string().regex(/^0x[a-fA-F0-9]+$/),
});

function clearNonceCookie(res: NextResponse) {
  res.cookies.set(WALLET_NONCE_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

function clientIp(request: Request): string {
  const xf = request.headers.get('x-forwarded-for');
  if (xf) {
    return xf.split(',')[0]?.trim() ?? 'unknown';
  }
  return request.headers.get('x-real-ip') ?? 'unknown';
}

/**
 * POST — 校验 SIWE，创建/关联 Supabase 用户并写入会话 Cookie（方案 A：admin generateLink + verifyOtp）。
 */
export async function POST(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json(
      {error: {code: 'server_error', message: '服务端认证配置不完整'}},
      {status: 500},
    );
  }

  const ip = clientIp(request);
  const limited = checkWalletVerifyRateLimit(ip);
  if (!limited.ok) {
    const res = NextResponse.json(
      {error: {code: 'rate_limited', message: '请求过于频繁，请稍后再试'}},
      {status: 429},
    );
    res.headers.set('Retry-After', String(limited.retryAfterSec));
    return res;
  }

  let parsedBody: z.infer<typeof bodySchema>;
  try {
    const raw = await request.json();
    parsedBody = bodySchema.parse(raw);
  } catch {
    return NextResponse.json(
      {error: {code: 'invalid_body', message: '请求体格式不正确'}},
      {status: 400},
    );
  }

  const {message, signature} = parsedBody;

  const cookieNonce = request.cookies.get(WALLET_NONCE_COOKIE_NAME)?.value ?? null;
  if (!cookieNonce) {
    const res = NextResponse.json(
      {error: {code: 'invalid_nonce', message: '缺少或已过期的登录随机数，请重新获取 nonce'}},
      {status: 401},
    );
    return res;
  }

  let parsed: ReturnType<typeof parseSiweMessage>;
  try {
    parsed = parseSiweMessage(message);
  } catch {
    const res = NextResponse.json(
      {error: {code: 'invalid_signature', message: '无法解析签名消息'}},
      {status: 401},
    );
    clearNonceCookie(res);
    return res;
  }

  if (!parsed.address || !parsed.nonce) {
    const res = NextResponse.json(
      {error: {code: 'invalid_signature', message: '签名消息缺少必要字段'}},
      {status: 401},
    );
    clearNonceCookie(res);
    return res;
  }

  if (parsed.nonce !== cookieNonce) {
    const res = NextResponse.json(
      {error: {code: 'invalid_nonce', message: '随机数不匹配，请重新登录'}},
      {status: 401},
    );
    clearNonceCookie(res);
    return res;
  }

  if (parsed.expirationTime) {
    const exp = parsed.expirationTime;
    if (Number.isNaN(exp.getTime()) || exp.getTime() < Date.now()) {
      const res = NextResponse.json(
        {error: {code: 'invalid_signature', message: '签名消息已过期'}},
        {status: 401},
      );
      clearNonceCookie(res);
      return res;
    }
  }

  let checksummed: `0x${string}`;
  try {
    checksummed = getAddress(parsed.address);
  } catch {
    const res = NextResponse.json(
      {error: {code: 'invalid_signature', message: '钱包地址无效'}},
      {status: 401},
    );
    clearNonceCookie(res);
    return res;
  }

  const messageOk = await verifyMessage({
    address: checksummed,
    message,
    signature: signature as `0x${string}`,
  }).catch(() => false);

  if (!messageOk) {
    const res = NextResponse.json(
      {error: {code: 'invalid_signature', message: '签名验证失败'}},
      {status: 401},
    );
    clearNonceCookie(res);
    return res;
  }

  const normalizedLower = checksummed.toLowerCase();
  const syntheticEmail = `${normalizedLower}@wallet.local`;

  let admin;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    const missingServiceRole =
      !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    const res = NextResponse.json(
      {
        error: {
          code: 'server_error',
          message: missingServiceRole
            ? '服务端缺少 SUPABASE_SERVICE_ROLE_KEY：钱包登录需用 service_role 在服务端创建/签发 Supabase 用户。请在项目根目录 .env.local 中配置（Supabase Dashboard → Project Settings → API → service_role secret），然后重启 next dev。'
            : '服务端无法初始化 Supabase 管理员客户端（请检查 NEXT_PUBLIC_SUPABASE_URL 与 SUPABASE_SERVICE_ROLE_KEY）。',
        },
      },
      {status: 500},
    );
    clearNonceCookie(res);
    return res;
  }

  const {error: createErr} = await admin.auth.admin.createUser({
    email: syntheticEmail,
    email_confirm: true,
    user_metadata: {
      wallet_address: checksummed,
      auth_method: 'wallet',
    },
  });

  const duplicateUser =
    !!createErr &&
    (createErr.status === 422 ||
      createErr.message.toLowerCase().includes('already') ||
      createErr.code === 'email_exists');

  if (createErr && !duplicateUser) {
    const res = NextResponse.json(
      {error: {code: 'server_error', message: '创建用户失败，请稍后重试'}},
      {status: 500},
    );
    clearNonceCookie(res);
    return res;
  }

  const {data: linkData, error: linkErr} = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: syntheticEmail,
  });

  const hashedToken = linkData?.properties?.hashed_token;
  if (linkErr || !hashedToken) {
    const res = NextResponse.json(
      {error: {code: 'server_error', message: '无法签发登录会话'}},
      {status: 500},
    );
    clearNonceCookie(res);
    return res;
  }

  /** 先收集 verifyOtp 写入的 Cookie，再一次性生成 JSON，便于在 body 中附带 tokens 供浏览器 setSession。 */
  const cookieWrites: Array<{name: string; value: string; options?: Parameters<NextResponse['cookies']['set']>[2]}> =
    [];

  const sessionClient = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookieWrites.push(...cookiesToSet);
      },
    },
  });

  const {data: otpData, error: verifyErr} = await sessionClient.auth.verifyOtp({
    type: 'magiclink',
    token_hash: hashedToken,
  });

  if (verifyErr) {
    const res = NextResponse.json(
      {error: {code: 'server_error', message: '会话建立失败，请重试'}},
      {status: 500},
    );
    clearNonceCookie(res);
    return res;
  }

  const session = otpData?.session;
  const access_token = session?.access_token;
  const refresh_token = session?.refresh_token;
  if (!access_token || !refresh_token) {
    const res = NextResponse.json(
      {error: {code: 'server_error', message: '会话建立失败，请重试'}},
      {status: 500},
    );
    clearNonceCookie(res);
    return res;
  }

  const jsonResponse = NextResponse.json({
    data: {
      success: true as const,
      address: checksummed,
      access_token,
      refresh_token,
    },
  });

  cookieWrites.forEach(({name, value, options}) => {
    jsonResponse.cookies.set(name, value, options);
  });

  clearNonceCookie(jsonResponse);
  jsonResponse.headers.set('Cache-Control', 'no-store');
  return jsonResponse;
}
