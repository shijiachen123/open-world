import {Skeleton} from '@/components/ui/skeleton';

function MiniCardSkeleton() {
  return (
    <div className="rounded-xl border border-white/10 bg-black/35 px-4 py-3">
      <div className="flex gap-3">
        <Skeleton className="size-10 shrink-0 rounded-lg bg-white/15" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-4 w-[88%] bg-white/20" />
          <Skeleton className="h-3 w-1/2 bg-white/12" />
          <Skeleton className="h-3 w-full bg-white/12" />
          <Skeleton className="h-3 w-[80%] bg-white/12" />
        </div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-2 border-t border-white/5 pt-3">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-14 bg-white/18" />
          <Skeleton className="h-2.5 w-20 bg-white/10" />
        </div>
        <Skeleton className="h-7 w-[5.5rem] rounded-lg bg-white/12" />
      </div>
    </div>
  );
}

function ColumnSkeleton() {
  return (
    <div className="relative flex flex-col rounded-2xl border border-border/60 bg-black/50 p-4 backdrop-blur-md">
      <div className="mb-4 space-y-2">
        <Skeleton className="h-6 w-36 bg-white/15" />
        <Skeleton className="h-3 w-full max-w-[14rem] bg-white/10" />
      </div>
      <div className="flex flex-col gap-2.5">
        <MiniCardSkeleton />
        <MiniCardSkeleton />
        <MiniCardSkeleton />
      </div>
    </div>
  );
}

export function QuestHubSpotlightSkeleton() {
  return (
    <section className="space-y-4" aria-busy="true" aria-label="精选专栏加载中">
      <div>
        <Skeleton className="h-7 w-28 bg-muted" />
        <Skeleton className="mt-2 h-3 w-64 max-w-full bg-muted" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <ColumnSkeleton />
        <ColumnSkeleton />
        <ColumnSkeleton />
      </div>
    </section>
  );
}
