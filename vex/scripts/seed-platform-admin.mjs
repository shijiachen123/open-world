#!/usr/bin/env node
/**
 * 创建（或更新）内置平台管理员：
 *   邮箱：admin@openworld.local（登录时填完整邮箱）
 *   密码：admin123
 * 并将其它用户的 app_role 从 admin 降级为 developer。
 *
 * 需要环境变量：NEXT_PUBLIC_SUPABASE_URL、SUPABASE_SERVICE_ROLE_KEY
 * 用法：在 vex 目录执行  npm run seed:admin
 */

import {createClient} from '@supabase/supabase-js';
import {readFileSync, existsSync} from 'node:fs';
import {resolve} from 'node:path';

const ADMIN_EMAIL = 'admin@openworld.local';
const ADMIN_PASSWORD = 'admin123';

function loadDotEnvFile() {
  const p = resolve(process.cwd(), '.env.local');
  if (!existsSync(p)) return;
  const raw = readFileSync(p, 'utf8');
  for (const line of raw.split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq <= 0) continue;
    const key = t.slice(0, eq).trim();
    let val = t.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadDotEnvFile();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRole) {
  console.error('缺少 NEXT_PUBLIC_SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY（可在 .env.local 中配置）。');
  process.exit(1);
}

const admin = createClient(url, serviceRole, {
  auth: {persistSession: false, autoRefreshToken: false},
});

async function findUserIdByEmail(email) {
  let page = 1;
  const perPage = 200;
  for (;;) {
    const {data, error} = await admin.auth.admin.listUsers({page, perPage});
    if (error) throw error;
    const users = data?.users ?? [];
    const hit = users.find((u) => (u.email ?? '').toLowerCase() === email.toLowerCase());
    if (hit) return hit.id;
    if (users.length < perPage) return null;
    page += 1;
  }
}

async function main() {
  let userId = await findUserIdByEmail(ADMIN_EMAIL);

  if (!userId) {
    const {data, error} = await admin.auth.admin.createUser({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      email_confirm: true,
      user_metadata: {full_name: 'OpenWorld 平台管理员'},
    });
    if (error) throw error;
    userId = data.user?.id;
    if (!userId) throw new Error('createUser 未返回 user.id');
    console.log('已创建 Auth 用户', ADMIN_EMAIL);
  } else {
    const {error} = await admin.auth.admin.updateUserById(userId, {
      password: ADMIN_PASSWORD,
      email_confirm: true,
    });
    if (error) throw error;
    console.log('已存在 Auth 用户，已重置密码并确认邮箱', ADMIN_EMAIL);
  }

  const {error: upErr} = await admin.from('openworld_user_prefs').upsert(
    {
      user_id: userId,
      app_role: 'admin',
      developer_profile: {},
      updated_at: new Date().toISOString(),
    },
    {onConflict: 'user_id'},
  );
  if (upErr) throw upErr;
  console.log('已写入 openworld_user_prefs.app_role = admin');

  const {error: demErr} = await admin
    .from('openworld_user_prefs')
    .update({app_role: 'developer', updated_at: new Date().toISOString()})
    .eq('app_role', 'admin')
    .neq('user_id', userId);
  if (demErr) throw demErr;
  console.log('已将其余用户的 admin 降级为 developer（若有）');

  console.log('\n完成。请使用邮箱登录：', ADMIN_EMAIL, '密码：', ADMIN_PASSWORD);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
