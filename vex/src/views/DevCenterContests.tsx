import Link from 'next/link';
import {Badge} from '@/components/ui/badge';
import {CONTESTS, CONTEST_ENTRIES} from '@/data/seedContests';
import {DEMO_DEVELOPER_ID} from '@/data/seedMarketplace';
import {CONTEST_STATUS_LABEL, contestStatusBadgeClass} from '@/lib/contest-i18n';

export default function DevCenterContests() {
  const myEntries = CONTEST_ENTRIES.filter((e) => e.developer_id === DEMO_DEVELOPER_ID);

  return (
    <div className="space-y-10 pb-12">
      <div>
        <h1 className="text-3xl font-light">参赛记录</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          开发者 <span className="font-mono text-xs">{DEMO_DEVELOPER_ID}</span> 的竞赛提交；申诉入口在结果公示期内开放。
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-medium">我的提交</h2>
        {myEntries.length === 0 ? (
          <p className="text-sm text-muted-foreground">暂无提交；前台竞赛详情页已下线，以下为历史归档。</p>
        ) : (
          <div className="overflow-x-auto rounded-xl ring-1 ring-border/50">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">竞赛</th>
                  <th className="px-4 py-3 font-medium">作品</th>
                  <th className="px-4 py-3 font-medium">提交时间</th>
                  <th className="px-4 py-3 font-medium">名次</th>
                </tr>
              </thead>
              <tbody>
                {myEntries.map((e) => {
                  const contest = CONTESTS.find((c) => c.id === e.contest_id);
                  return (
                    <tr key={e.id} className="border-t border-border/40">
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">{contest?.title ?? e.contest_id}</p>
                        {contest ? (
                          <Badge className={`mt-1 ${contestStatusBadgeClass(contest.status)}`}>
                            {CONTEST_STATUS_LABEL[contest.status]}
                          </Badge>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{e.agent_name}</p>
                        <p className="line-clamp-2 text-xs text-muted-foreground">{e.description}</p>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {e.submitted_at ? new Date(e.submitted_at).toLocaleString() : '—'}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {e.rank != null ? `第 ${e.rank} 名` : '评审中'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">平台竞赛一览（快捷）</h2>
        <ul className="space-y-2 text-sm">
          {CONTESTS.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/30 px-4 py-3 ring-1 ring-border/40">
              <span className="font-medium text-foreground">{c.title}</span>
              <span className="text-xs text-muted-foreground">公示 {c.result_at}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap gap-4 text-sm">
        <Link href="/dev-center" className="text-muted-foreground hover:text-foreground">
          ← 工作台首页
        </Link>
      </div>
    </div>
  );
}
