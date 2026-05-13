import {redirect} from 'next/navigation';

/** 旧路径「Agent 审核」，已迁移为 Supabase 任务列表 `/console/tasks`。 */
export default function ConsoleAgentsRedirectPage() {
  redirect('/console/tasks');
}
