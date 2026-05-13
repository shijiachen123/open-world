import {Suspense} from 'react';

import QuestHub from '@/views/QuestHub';

export default function Page() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-muted-foreground">加载任务大厅…</div>}>
      <QuestHub />
    </Suspense>
  );
}
