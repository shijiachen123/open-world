/** 路由段加载时与 Suspense 对齐的全局占位（与 AppLayout 内 RouteChangeLoading 叠加） */
export default function Loading() {
  return (
    <div
      className="flex min-h-[50vh] flex-col items-center justify-center gap-3 px-4"
      aria-busy
      aria-label="加载中"
    >
      <div className="size-9 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      <p className="text-sm text-muted-foreground">加载中…</p>
    </div>
  );
}
