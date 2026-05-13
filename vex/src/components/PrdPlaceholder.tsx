import Link from 'next/link';

type NavLink = {href: string; label: string};

export default function PrdPlaceholder({
  title,
  summary,
  bullets,
  links,
}: {
  title: string;
  summary: string;
  bullets?: string[];
  links?: NavLink[];
}) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">PRD 路由占位</p>
        <h1 className="mt-2 text-3xl font-light">{title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{summary}</p>
      </div>
      {bullets && bullets.length > 0 ? (
        <ul className="list-inside list-disc space-y-2 text-sm text-muted-foreground">
          {bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      ) : null}
      {links && links.length > 0 ? (
        <div className="flex flex-wrap gap-3">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              {l.label}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
