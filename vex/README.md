# OpenWorld VEX (Next.js)

VEX 前端：Next.js 15（App Router）+ React 19 + Tailwind CSS v4。

## 本地运行

1. 安装依赖：`npm install`
2. 开发：`npm run dev`（默认 http://localhost:3000）
3. 生产构建：`npm run build`，启动：`npm run start`

## 结构说明

- `src/app/`：路由与根布局（`layout.tsx`、`globals.css`、`providers.tsx`）
- `src/views/`：各页面 UI（原 `src/pages`，为避免与 Next 的 Pages Router 冲突而改名）
- `src/components/`、`src/context/`、`src/lib/`、`src/types/`、`src/data/`：组件与领域逻辑

## 环境变量

复制 `.env.example` 为 `.env.local` 并填写（Next 会自动加载 `.env.local`）。详见 `.env.local.example` 中的逐项说明。

## Supabase

已集成 `@supabase/supabase-js`、`@supabase/ssr`。

### 登录与用户账号（Auth）

**是的：登录与用户会话走的是 Supabase Auth**，不是自建账号服务器。

- **邮箱密码**：`src/components/auth/EmailPasswordAuthForm.tsx`（`signInWithPassword` / `signUp`）
- **Google**：`src/components/auth/GoogleSignInButton.tsx`（OAuth，`/auth/callback` 交换会话）
- **钱包**：`src/components/auth/WalletSignInButton.tsx`（校验通过后 `setSession`）
- **浏览器会话**：`src/hooks/useSupabaseSessionUser.ts`、`src/lib/supabase/client.ts`
- **服务端会话刷新**：`src/lib/supabase/middleware.ts` + 根目录 `src/middleware.ts`（cookie）
- **退出**：`src/components/layout/UserMenu.tsx`、`src/app/api/auth/sign-out/route.ts`

设置 Redirect URLs、启用邮箱/Google 等在 Supabase Dashboard → Authentication。

### 内置平台管理员（仅一个）

演示/本地环境使用固定管理员账号（**不是**裸用户名 `admin`，登录框填**完整邮箱**）：

| 项目 | 值 |
|------|-----|
| 登录邮箱 | `admin@openworld.local` |
| 密码 | `admin123` |

1. 在 `.env.local` 配置好 `NEXT_PUBLIC_SUPABASE_URL` 与 **`SUPABASE_SERVICE_ROLE_KEY`**（仅用于本机脚本，勿提交密钥）。
2. 在 `vex` 目录执行：**`npm run seed:admin`**  
   会创建或更新上述 Auth 用户、将 `openworld_user_prefs.app_role` 设为 `admin`，并把**其它用户**的 `admin` 全部降级为 `developer`。
3. 执行迁移 **`20260516180000_openworld_admin_set_user_prefs_role.sql`** 后，控制台「用户管理」里**无法**把任意邮箱设为 `admin`，仅 `admin@openworld.local` 可被设为管理员。

若登录仍提示「邮箱或密码不正确」，多半是 **Auth 里缺少 `auth.identities` 行** 或邮箱未确认。可再执行迁移 **`20260516200000_seed_platform_admin_auth.sql`**（在 Dashboard SQL 粘贴执行或 `supabase db push`），会用 `crypt` 写入密码并补全 identities。

前台页脚「身份」切换**不包含**平台管理员；控制台需**已登录**且云端角色为 `admin` 才可进入。

### 集成路径（代码导航）

- `src/lib/supabase/server.ts`：Route Handler / Server Component 内创建带 cookie 的客户端。
- `src/lib/supabase/client.ts`：浏览器端 `getSupabaseBrowserClient()`。
- `src/utils/supabase/*`：已废弃别名，请优先使用 `src/lib/supabase/`。

示例页面：`src/app/supabase-todos`（需自建 `todos` 表与 RLS）。不需要时可删除该路由目录。

### 数据持久化约定（重要）

**凡涉及「跨会话 / 跨设备 / 需与用户绑定」的读写，应使用 Supabase（Postgres 表 + RLS，必要时 Storage），不要依赖浏览器长期存储。**

| 做法 | 说明 |
|------|------|
| 推荐 | 业务数据写入 **`public` 下的业务表**，用 **`auth.uid()`** 做 RLS；二进制用大对象可走 **Supabase Storage**，表里只存路径与元数据。 |
| 避免 | 用 **`localStorage` / `sessionStorage`** 存草稿、资料字段、用户配置等业务数据（易丢失、难多端同步、也难合规）。 |
| 例外 | 纯瞬时 UX（例如仅当前页的 UI 状态、未提交的极小草稿若没有产品上云需求）可酌情仅用内存；**一旦要与账号关联备份，一律走 Supabase**。 |

本项目示例：

- **草稿正文**：表 `agent_task_drafts`，迁移 `supabase/migrations/20260507140000_agent_task_drafts.sql`。
- **参考资料文件**：私有 Storage 桶 `agent-task-references`，迁移 `supabase/migrations/20260509120000_agent_task_references_bucket.sql`。

均在 Dashboard → SQL Editor 执行全文（或 CLI `db push`）。参见 `.env.local.example`。

可选：`npx skills add supabase/agent-skills`（为 Agent 增加 Supabase 相关技能说明，与运行时无关）。
