import Image from 'next/image';
import Link from 'next/link';
import {ArrowLeft, MapPin} from 'lucide-react';

import {formatDeveloperRating} from '@/data/seedDevelopers';
import {Badge} from '@/components/ui/badge';
import type {PublicDeveloper} from '@/types/developer-public';

export default function DeveloperProfilePage({developer: d}: {developer: PublicDeveloper}) {
  return (
    <div className="mx-auto max-w-4xl space-y-10 pb-16">
      <Link
        href="/dev-center"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        返回开发者中心
      </Link>

      <section className="overflow-hidden rounded-2xl border border-border bg-card/50 shadow-sm ring-1 ring-border/50">
        <div className="relative h-36 bg-gradient-to-br from-primary/20 via-muted to-muted md:h-44" />
        <div className="relative px-6 pb-8 pt-0 md:px-10">
          <div className="-mt-16 flex flex-col gap-6 md:-mt-20 md:flex-row md:items-end md:gap-8">
            <div className="relative size-28 shrink-0 overflow-hidden rounded-2xl border-4 border-card bg-card shadow-md ring-1 ring-border md:size-32">
              <Image src={d.avatar_url} alt="" fill className="object-cover" sizes="128px" />
            </div>
            <div className="min-w-0 flex-1 space-y-2 pb-1 pt-2 md:pt-0">
              <div className="flex flex-wrap items-baseline gap-2">
                <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{d.display_name}</h1>
                <span className="font-mono text-sm text-muted-foreground">@{d.handle}</span>
              </div>
              <p className="text-sm text-muted-foreground md:text-base">{d.headline}</p>
              <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                <span className="text-amber-600 dark:text-amber-400">
                  ★ {formatDeveloperRating(d.rating_avg, d.rating_count)}
                </span>
                <span>
                  完成任务 <strong className="text-foreground">{d.tasks_completed}</strong>
                </span>
                {d.location ? (
                  <span className="flex items-center gap-1">
                    <MapPin className="size-4 shrink-0" aria-hidden />
                    {d.location}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="mt-8 space-y-6 border-t border-border/60 pt-8">
            <div>
              <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">关于</h2>
              <p className="mt-2 text-sm leading-relaxed text-foreground/90">{d.bio}</p>
            </div>
            <div>
              <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">技能</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {d.skills.map((s) => (
                  <Badge key={s} variant="secondary">
                    {s}
                  </Badge>
                ))}
              </div>
            </div>
            {d.highlights.length > 0 ? (
              <div>
                <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">亮点</h2>
                <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-foreground/90">
                  {d.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-medium tracking-tight">作品集</h2>
        <ul className="grid gap-6 md:grid-cols-2">
          {d.portfolio.map((item) => (
            <li
              key={item.title}
              className="overflow-hidden rounded-xl border border-border/80 bg-muted/20 ring-1 ring-border/40"
            >
              <div className="relative aspect-[16/10] w-full bg-muted">
                <Image src={item.image_url} alt="" fill className="object-cover" sizes="(max-width: 768px) 100vw, 50vw" />
              </div>
              <div className="space-y-2 p-4">
                <h3 className="font-medium leading-snug">{item.title}</h3>
                <p className="text-xs leading-relaxed text-muted-foreground">{item.description}</p>
                {item.tags?.length ? (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {item.tags.map((t) => (
                      <Badge key={t} variant="outline" className="text-[10px] font-normal">
                        {t}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
