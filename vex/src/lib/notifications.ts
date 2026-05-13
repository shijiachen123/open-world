import type {AppMessage} from '@/types/openworld';

/** 顶部通知 Tab：按用户关心维度，不按事件细类 */
export type NotificationTab = 'all' | 'task' | 'funds' | 'system';

export function notificationTab(m: AppMessage): Exclude<NotificationTab, 'all'> {
  if (m.category === 'payout') return 'funds';
  if (m.category === 'system' || m.category === 'dm') return 'system';
  return 'task';
}

export function messageMatchesTab(m: AppMessage, tab: NotificationTab): boolean {
  if (tab === 'all') return true;
  return notificationTab(m) === tab;
}
