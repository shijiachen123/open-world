'use client';

import {NotificationsPanel} from '@/components/notifications/NotificationsPanel';

export default function Notifications() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-light tracking-tight">通知</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          任务进展、资金到账与系统公告；顶部铃铛可快速浏览，此处保留完整历史。
        </p>
      </div>
      <NotificationsPanel variant="page" />
    </div>
  );
}
