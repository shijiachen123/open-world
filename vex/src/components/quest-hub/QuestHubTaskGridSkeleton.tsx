import {Skeleton} from '@/components/ui/skeleton';

function TaskCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-md">
      <Skeleton className="h-36 w-full rounded-none rounded-t-xl" />
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-28" />
        </div>
        <Skeleton className="h-7 w-[90%]" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-[94%]" />
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-6 w-14 rounded-full" />
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="h-6 w-16 rounded-full" />
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-border/40 pt-3">
          <div className="space-y-2">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3 w-12" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
        <Skeleton className="h-9 w-24 rounded-xl" />
      </div>
    </div>
  );
}

type Props = {
  /** 骨架卡片数量（偶数在双列下更整齐） */
  count?: number;
};

export function QuestHubTaskGridSkeleton({count = 6}: Props) {
  return (
    <div
      className="grid gap-6 md:grid-cols-2"
      aria-busy="true"
      aria-label="任务列表加载中"
    >
      {Array.from({length: count}, (_, i) => (
        <TaskCardSkeleton key={i} />
      ))}
    </div>
  );
}
