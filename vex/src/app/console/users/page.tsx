'use client';

import {RefreshCw} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {Button} from '@/components/ui/button';
import {
  adminUpdateOpenworldUserPrefsRole,
  fetchAllOpenworldUserPrefs,
  type OpenworldUserPrefsRow,
} from '@/lib/openworld-user-prefs/supabase-client';
import {ROLE_LABEL} from '@/lib/labels';
import {normalizeDeveloperProfile} from '@/data/defaultProfile';
import type {UserRole} from '@/types/openworld';

const ROLE_OPTIONS = Object.keys(ROLE_LABEL) as UserRole[];

function roleOptionsForRow(current: UserRole): UserRole[] {
  const base = ROLE_OPTIONS.filter((o) => o !== 'admin');
  if (current === 'admin') return [...base, 'admin'];
  return base;
}

function dispatchToast(title: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('openworld:toast', {detail: {title}}));
}

function profilePreview(raw: unknown): string {
  const p = normalizeDeveloperProfile(raw);
  const name = p.displayName?.trim();
  const handle = p.handle?.trim();
  if (name && handle) return `${name} (@${handle})`;
  if (name) return name;
  if (handle) return `@${handle}`;
  return '—';
}

export default function ConsoleUsersPage() {
  const [rows, setRows] = useState<OpenworldUserPrefsRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetchAllOpenworldUserPrefs();
    setRows(res.rows);
    setError(res.error);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onRoleChange = async (userId: string, next: UserRole) => {
    setUpdatingId(userId);
    const {error: err} = await adminUpdateOpenworldUserPrefsRole(userId, next);
    setUpdatingId(null);
    if (err) {
      dispatchToast(`更新角色失败：${err}`);
      return;
    }
    dispatchToast('角色已更新');
    setRows((prev) => prev.map((r) => (r.user_id === userId ? {...r, app_role: next} : r)));
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">用户管理</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            数据来自 Supabase 表{' '}
            <span className="font-mono text-xs">openworld_user_prefs</span>
            。仅邮箱 <span className="font-mono text-xs">admin@openworld.local</span> 可被设为平台管理员；在仓库根执行{' '}
            <span className="font-mono text-xs">npm run seed:admin</span> 可创建该账号并降级其它 admin。
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-2"
          disabled={loading}
          onClick={() => void load()}
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} aria-hidden />
          刷新
        </Button>
      </div>

      {error ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          加载失败：{error}
        </p>
      ) : null}

      {loading && rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">正在加载…</p>
      ) : null}

      {!loading && rows.length === 0 && !error ? (
        <p className="text-sm text-muted-foreground">暂无用户偏好记录（尚无用户登录并写入）。</p>
      ) : null}

      {rows.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">用户 ID</th>
                <th className="px-4 py-3 font-medium">档案预览</th>
                <th className="px-4 py-3 font-medium">账号类型</th>
                <th className="px-4 py-3 font-medium">角色</th>
                <th className="px-4 py-3 font-medium">更新时间</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.user_id} className="border-b border-border/60 last:border-0">
                  <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">{r.user_id}</td>
                  <td className="max-w-[280px] px-4 py-3">
                    <span className="truncate block" title={profilePreview(r.developer_profile)}>
                      {profilePreview(r.developer_profile)}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                    {r.account_kind === 'test' ? (
                      <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-200">
                        测试
                      </span>
                    ) : (
                      '正式'
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      className="w-full max-w-[200px] rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                      value={r.app_role}
                      disabled={updatingId === r.user_id}
                      onChange={(e) =>
                        void onRoleChange(r.user_id, e.target.value as UserRole)
                      }
                      aria-label={`角色：${r.user_id}`}
                    >
                      {roleOptionsForRow(r.app_role).map((opt) => (
                        <option key={opt} value={opt}>
                          {ROLE_LABEL[opt]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                    {new Date(r.updated_at).toLocaleString('zh-CN', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
