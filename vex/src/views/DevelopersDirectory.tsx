import Image from 'next/image';
import Link from 'next/link';
import {ArrowUpRight, MapPin} from 'lucide-react';

import {formatDeveloperRating, listPublicDevelopers} from '@/data/seedDevelopers';
import {Badge} from '@/components/ui/badge';

/**
 * 公开人才栅格（嵌在开发者中心首页），链接至 `/dev-center/[handle]`。
 */
export default function DevelopersDirectory() {
  const developers = listPublicDevelopers();

  return (
    <section>
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {developers.map((d) => (
          <li key={d.handle}>
            <Link
              href={`/dev-center/${encodeURIComponent(d.handle)}`}
              className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border/80 bg-card/40 ring-1 ring-border/40 transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-lg hover:shadow-primary/5"
            >
              <div className="relative aspect-[5/3] w-full overflow-hidden bg-muted">
                <Image
                  src={d.avatar_url}
                  alt=""
                  fill
                  className="object-cover transition duration-500 group-hover:scale-[1.03]"
                  sizes="(max-width: 768px) 100vw, 33vw"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4">
                  <div>
                    <p className="text-lg font-semibold text-white">{d.display_name}</p>
                    <p className="font-mono text-xs text-white/80">@{d.handle}</p>
                  </div>
                  <span className="flex size-9 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm transition group-hover:bg-white/25">
                    <ArrowUpRight className="size-4" aria-hidden />
                  </span>
                </div>
              </div>

              <div className="flex flex-1 flex-col gap-3 p-4">
                <p className="line-clamp-2 text-sm text-muted-foreground">{d.headline}</p>
                <div className="flex flex-wrap gap-1.5">
                  {d.skills.slice(0, 4).map((s) => (
                    <Badge key={s} variant="secondary" className="font-normal">
                      {s}
                    </Badge>
                  ))}
                  {d.skills.length > 4 ? (
                    <Badge variant="outline" className="font-normal text-muted-foreground">
                      +{d.skills.length - 4}
                    </Badge>
                  ) : null}
                </div>
                <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3 text-xs text-muted-foreground">
                  <span>
                    完成任务 <strong className="text-foreground">{d.tasks_completed}</strong>
                  </span>
                  <span className="text-amber-600 dark:text-amber-400">
                    ★ {formatDeveloperRating(d.rating_avg, d.rating_count)}
                  </span>
                </div>
                {d.location ? (
                  <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <MapPin className="size-3 shrink-0" aria-hidden />
                    {d.location}
                  </p>
                ) : null}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
