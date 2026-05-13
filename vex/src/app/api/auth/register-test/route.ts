import {NextResponse} from 'next/server';
import {z} from 'zod';

import {MAGIC_REGISTER_VERIFICATION_CODE} from '@/lib/auth/magic-register';
import {createSupabaseAdminClient} from '@/lib/supabase/admin';
import {createNewUserDeveloperProfile} from '@/data/defaultProfile';

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(128),
  verificationCode: z.string(),
  appRole: z.enum(['requester', 'developer']),
});

/**
 * 测试注册：万能验证码与 MAGIC_REGISTER_VERIFICATION_CODE 一致时，
 * 用 Admin API 创建已确认邮箱的用户，并写入 openworld_user_prefs.account_kind = test。
 * 生产环境可设 OPENWORLD_DISABLE_MAGIC_REGISTER=1 关闭。
 */
export async function POST(request: Request) {
  if (process.env.OPENWORLD_DISABLE_MAGIC_REGISTER === '1') {
    return NextResponse.json({ok: false, error: '已关闭万能验证码注册'}, {status: 403});
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ok: false, error: '请求体须为 JSON'}, {status: 400});
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ok: false, error: '邮箱或密码格式无效'}, {status: 400});
  }

  const {email, password, verificationCode, appRole} = parsed.data;
  if (verificationCode.trim() !== MAGIC_REGISTER_VERIFICATION_CODE) {
    return NextResponse.json({ok: false, error: '验证码不正确'}, {status: 400});
  }

  try {
    const admin = createSupabaseAdminClient();
    const {data: created, error: createErr} = await admin.auth.admin.createUser({
      email: email.trim().toLowerCase(),
      password,
      email_confirm: true,
      user_metadata: {
        openworld_account_kind: 'test',
        openworld_app_role: appRole,
      },
    });

    if (createErr || !created.user) {
      const msg = createErr?.message ?? '创建用户失败';
      if (/already|registered|exists/i.test(msg)) {
        return NextResponse.json({ok: false, error: '该邮箱已注册，请使用「登录」'}, {status: 409});
      }
      return NextResponse.json({ok: false, error: msg}, {status: 400});
    }

    const uid = created.user.id;
    const {error: prefsErr} = await admin.from('openworld_user_prefs').upsert(
      {
        user_id: uid,
        app_role: appRole,
        developer_profile: createNewUserDeveloperProfile(),
        account_kind: 'test',
        updated_at: new Date().toISOString(),
      },
      {onConflict: 'user_id'},
    );

    if (prefsErr) {
      await admin.auth.admin.deleteUser(uid);
      return NextResponse.json(
        {ok: false, error: `写入用户偏好失败：${prefsErr.message}（已回滚 Auth 用户）`},
        {status: 500},
      );
    }

    const res = NextResponse.json({ok: true as const, userId: uid});
    res.headers.set('Cache-Control', 'no-store');
    return res;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes('SUPABASE_SERVICE_ROLE_KEY') || msg.includes('NEXT_PUBLIC_SUPABASE_URL')) {
      return NextResponse.json({ok: false, error: '服务端未配置 Supabase Admin'}, {status: 503});
    }
    return NextResponse.json({ok: false, error: msg}, {status: 500});
  }
}
