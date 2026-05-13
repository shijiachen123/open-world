import DevelopersDirectory from '@/views/DevelopersDirectory';

export default function DevCenterHub() {
  return (
    <div className="mx-auto max-w-6xl space-y-14 pb-16">
      <header className="space-y-2 border-b border-border/60 pb-8">
        <h1 className="text-3xl font-light tracking-tight md:text-4xl">开发者中心</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          公开人才展示：技能、完成任务与评分；点开进入个人作品集，方便需求方发现合作者。
        </p>
      </header>

      <DevelopersDirectory />
    </div>
  );
}
