/**
 * 线上 SaaS / 站点根地址（不含末尾 `/`）。
 * 设置后「查看任务状态」等会跳转到该域名（便于本地开发打开已部署环境）。
 *
 * 示例：`NEXT_PUBLIC_APP_ORIGIN=https://app.example.com`
 */
export function getPublicAppOrigin(): string {
  const raw = (process.env.NEXT_PUBLIC_APP_ORIGIN ?? process.env.NEXT_PUBLIC_SITE_URL ?? '').trim();
  return raw.replace(/\/+$/, '');
}

/** 站内路径或已是绝对 URL；无配置时返回相对路径 */
export function publicAppHref(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = getPublicAppOrigin();
  const p = path.startsWith('/') ? path : `/${path}`;
  return base ? `${base}${p}` : p;
}
