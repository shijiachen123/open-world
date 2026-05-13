import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="vex-h2">页面不存在</h1>
      <p className="text-muted-foreground">该路径没有对应内容。</p>
      <Link href="/" className="vex-btn-primary inline-flex rounded-xl px-5 py-2.5 text-sm">
        返回首页
      </Link>
    </div>
  );
}
