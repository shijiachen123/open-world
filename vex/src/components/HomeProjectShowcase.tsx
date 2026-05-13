'use client';

import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  Search,
  ThumbsUp,
} from 'lucide-react';
import Image from 'next/image';
import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';

const CATEGORIES = [
  {id: 'customer-service', label: '客服服务'},
  {id: 'data-analysis', label: '数据分析'},
  {id: 'workflow-automation', label: '流程自动化'},
  {id: 'content-creation', label: '内容创作'},
  {id: 'companion', label: '情感陪伴'},
  {id: 'education', label: '学习教育'},
  {id: 'life-tools', label: '生活工具'},
  {id: 'marketing-growth', label: '营销增长'},
  {id: 'code-dev', label: '代码开发'},
  {id: 'vertical-industry', label: '行业垂直'},
  {id: 'multimodal', label: '多模态交互'},
  {id: 'decision-advisory', label: '决策咨询'},
] as const;

type CatId = (typeof CATEGORIES)[number]['id'];

type ShowcaseProject = {
  id: string;
  title: string;
  tag: string;
  authorName: string;
  authorAvatar: string;
  image: string;
  likes: number;
  views: number;
  categories: CatId[];
  createdAt: string;
};

/** 每条模板的 tag 与 categories 主分类一致，便于按分类筛选与展示 */
const PROJECTS: ShowcaseProject[] = [
  {
    id: '1',
    title: '灵犀客服 Copilot',
    tag: '客服服务',
    authorName: 'Alex Chen',
    authorAvatar: 'https://i.pravatar.cc/80?u=oneflow',
    image: 'https://picsum.photos/seed/ow1/640/480',
    likes: 128,
    views: 2400,
    categories: ['customer-service', 'workflow-automation'],
    createdAt: '2026-04-12',
  },
  {
    id: '2',
    title: '经营透视 BI',
    tag: '数据分析',
    authorName: 'Studio North',
    authorAvatar: 'https://i.pravatar.cc/80?u=nexus',
    image: 'https://picsum.photos/seed/ow2/640/480',
    likes: 89,
    views: 1820,
    categories: ['data-analysis', 'decision-advisory'],
    createdAt: '2026-04-10',
  },
  {
    id: '3',
    title: '流程编排中心',
    tag: '流程自动化',
    authorName: 'Mira Wu',
    authorAvatar: 'https://i.pravatar.cc/80?u=lumen',
    image: 'https://picsum.photos/seed/ow3/640/480',
    likes: 256,
    views: 5100,
    categories: ['workflow-automation', 'code-dev'],
    createdAt: '2026-04-08',
  },
  {
    id: '4',
    title: '爆款文案工厂',
    tag: '内容创作',
    authorName: 'Jordan Lee',
    authorAvatar: 'https://i.pravatar.cc/80?u=pulse',
    image: 'https://picsum.photos/seed/ow4/640/480',
    likes: 142,
    views: 980,
    categories: ['content-creation', 'marketing-growth'],
    createdAt: '2026-04-05',
  },
  {
    id: '5',
    title: '心语陪伴舱',
    tag: '情感陪伴',
    authorName: 'NOON Lab',
    authorAvatar: 'https://i.pravatar.cc/80?u=kitchen',
    image: 'https://picsum.photos/seed/ow5/640/480',
    likes: 67,
    views: 1340,
    categories: ['companion', 'multimodal'],
    createdAt: '2026-04-03',
  },
  {
    id: '6',
    title: '考研答疑 Tutor',
    tag: '学习教育',
    authorName: 'Edu Stack',
    authorAvatar: 'https://i.pravatar.cc/80?u=academy',
    image: 'https://picsum.photos/seed/ow6/640/480',
    likes: 312,
    views: 8900,
    categories: ['education', 'content-creation'],
    createdAt: '2026-04-01',
  },
  {
    id: '7',
    title: '一日助手',
    tag: '生活工具',
    authorName: 'Pixel Forge',
    authorAvatar: 'https://i.pravatar.cc/80?u=atlas',
    image: 'https://picsum.photos/seed/ow7/640/480',
    likes: 54,
    views: 760,
    categories: ['life-tools', 'customer-service'],
    createdAt: '2026-03-28',
  },
  {
    id: '8',
    title: '增长实验台',
    tag: '营销增长',
    authorName: 'Rapid UI',
    authorAvatar: 'https://i.pravatar.cc/80?u=velocity',
    image: 'https://picsum.photos/seed/ow8/640/480',
    likes: 198,
    views: 420,
    categories: ['marketing-growth', 'vertical-industry'],
    createdAt: '2026-03-25',
  },
  {
    id: '9',
    title: 'Repo 脚手架',
    tag: '代码开发',
    authorName: 'DevGrid',
    authorAvatar: 'https://i.pravatar.cc/80?u=devgrid',
    image: 'https://picsum.photos/seed/ow9/640/480',
    likes: 241,
    views: 3200,
    categories: ['code-dev', 'workflow-automation'],
    createdAt: '2026-03-22',
  },
  {
    id: '10',
    title: '保险核保助手',
    tag: '行业垂直',
    authorName: 'FinSense',
    authorAvatar: 'https://i.pravatar.cc/80?u=finsense',
    image: 'https://picsum.photos/seed/ow10/640/480',
    likes: 76,
    views: 1510,
    categories: ['vertical-industry', 'decision-advisory'],
    createdAt: '2026-03-20',
  },
  {
    id: '11',
    title: '视听理解引擎',
    tag: '多模态交互',
    authorName: 'Omni Labs',
    authorAvatar: 'https://i.pravatar.cc/80?u=omni',
    image: 'https://picsum.photos/seed/ow11/640/480',
    likes: 163,
    views: 2890,
    categories: ['multimodal', 'content-creation'],
    createdAt: '2026-03-18',
  },
  {
    id: '12',
    title: '战情研判室',
    tag: '决策咨询',
    authorName: 'NorthStar',
    authorAvatar: 'https://i.pravatar.cc/80?u=north',
    image: 'https://picsum.photos/seed/ow12/640/480',
    likes: 91,
    views: 1120,
    categories: ['decision-advisory', 'data-analysis'],
    createdAt: '2026-03-15',
  },
];

const PAGE_SIZE = 12;
/** 列表底部进入视口时，前几次自动加载（无需点按钮）；之后仅手动「加载更多」 */
const SCROLL_AUTO_LOAD_TIMES = 3;

/** 扩充列表以便分页与「加载更多」 */
const SHOWCASE_POOL: ShowcaseProject[] = Array.from({length: 72}, (_, i) => {
  const templateCount = PROJECTS.length;
  const b = PROJECTS[i % templateCount];
  const n = i + 1;
  return {
    ...b,
    id: `show-${n}`,
    title: i < templateCount ? b.title : `${b.title} · ${n}`,
    categories: [...b.categories],
    image: `https://picsum.photos/seed/show${n}/640/480`,
    likes: b.likes + (i % 31),
    views: b.views + i * 19,
    createdAt: new Date(Date.UTC(2026, 3, 28 - (i % 55))).toISOString().slice(0, 10),
  };
});

const SORT_OPTIONS = [
  {id: 'latest', label: '最新发布'},
  {id: 'likes', label: '最多点赞'},
] as const;

export default function HomeProjectShowcase() {
  const [query, setQuery] = useState('');
  const [sortId, setSortId] = useState<(typeof SORT_OPTIONS)[number]['id']>('latest');
  const [activeCat, setActiveCat] = useState<CatId | 'all'>('all');
  const [sortOpen, setSortOpen] = useState(false);
  const catScrollRef = useRef<HTMLDivElement>(null);
  const sortWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sortOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (sortWrapRef.current && !sortWrapRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [sortOpen]);

  const scrollCats = useCallback((dir: -1 | 1) => {
    const el = catScrollRef.current;
    if (!el) return;
    el.scrollBy({left: dir * 220, behavior: 'smooth'});
  }, []);

  const filtered = useMemo(() => {
    let list = [...SHOWCASE_POOL];
    if (activeCat !== 'all') {
      list = list.filter((p) => p.categories.includes(activeCat));
    }
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) || p.authorName.toLowerCase().includes(q),
      );
    }
    if (sortId === 'likes') {
      list.sort((a, b) => b.likes - a.likes);
    } else {
      list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    }
    return list;
  }, [activeCat, query, sortId]);

  const filterKey = useMemo(
    () => `${activeCat}|${query.trim()}|${sortId}`,
    [activeCat, query, sortId],
  );

  const maxPages = useMemo(
    () => Math.max(1, Math.ceil(filtered.length / PAGE_SIZE)),
    [filtered.length],
  );

  const [loadedPages, setLoadedPages] = useState(1);
  const [pagingBusy, setPagingBusy] = useState(false);
  const [scrollAutoLeft, setScrollAutoLeft] = useState(SCROLL_AUTO_LOAD_TIMES);
  const filteredRef = useRef(filtered);
  filteredRef.current = filtered;
  const loadedPagesRef = useRef(1);
  loadedPagesRef.current = loadedPages;
  const maxPagesRef = useRef(1);
  maxPagesRef.current = maxPages;
  const pagingBusyRef = useRef(false);
  pagingBusyRef.current = pagingBusy;
  const scrollAutoLeftRef = useRef(SCROLL_AUTO_LOAD_TIMES);
  scrollAutoLeftRef.current = scrollAutoLeft;
  const manualLoadLock = useRef(false);
  const listFootRef = useRef<HTMLDivElement>(null);
  /** 筛选变化后，需再向下滚动超过该 scrollY 才允许底部自动加载，避免首屏锚点已在视口内连刷 */
  const minScrollYForFootLoadRef = useRef(0);

  useLayoutEffect(() => {
    const list = filteredRef.current;
    setLoadedPages(list.length > 0 ? 1 : 0);
    setPagingBusy(false);
    scrollAutoLeftRef.current = SCROLL_AUTO_LOAD_TIMES;
    setScrollAutoLeft(SCROLL_AUTO_LOAD_TIMES);
    if (typeof window !== 'undefined') {
      minScrollYForFootLoadRef.current = window.scrollY + 48;
    }
  }, [filterKey]);

  const appendNextPage = useCallback(async (via: 'scroll' | 'manual') => {
    if (manualLoadLock.current) return;
    if (loadedPagesRef.current >= maxPagesRef.current) return;
    if (via === 'manual' && scrollAutoLeftRef.current > 0) return;

    manualLoadLock.current = true;
    setPagingBusy(true);
    pagingBusyRef.current = true;
    try {
      await new Promise<void>((r) => setTimeout(r, 650));
      if (via === 'scroll' && scrollAutoLeftRef.current > 0) {
        scrollAutoLeftRef.current -= 1;
        setScrollAutoLeft((n) => Math.max(0, n - 1));
      }
      setLoadedPages((n) => Math.min(n + 1, maxPagesRef.current));
    } finally {
      setPagingBusy(false);
      pagingBusyRef.current = false;
      manualLoadLock.current = false;
    }
  }, []);

  useEffect(() => {
    const node = listFootRef.current;
    if (!node || filteredRef.current.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        if (typeof window !== 'undefined' && window.scrollY < minScrollYForFootLoadRef.current) {
          return;
        }
        if (pagingBusyRef.current) return;
        if (loadedPagesRef.current >= maxPagesRef.current) return;
        if (scrollAutoLeftRef.current <= 0) return;

        io.unobserve(node);
        void appendNextPage('scroll').finally(() => {
          requestAnimationFrame(() => {
            const n = listFootRef.current;
            if (n) io.observe(n);
          });
        });
      },
      {root: null, rootMargin: '0px 0px 200px 0px', threshold: 0},
    );

    io.observe(node);
    return () => io.disconnect();
  }, [filterKey, appendNextPage]);

  const visibleProjects = useMemo(
    () => filtered.slice(0, loadedPages * PAGE_SIZE),
    [filtered, loadedPages],
  );

  const hasMorePages = loadedPages < maxPages;
  const showPager = filtered.length > 0;
  /** 仍有滚动自动次数时，禁止用手动按钮抢跑 */
  const loadMoreDisabled = pagingBusy || (hasMorePages && scrollAutoLeft > 0);

  return (
    <section className="relative">
      <div className="relative space-y-6">
        {/* 顶栏：搜索 + 排序 + 分类横滑 + 箭头 */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-4">
          <div className="flex w-full shrink-0 flex-col gap-2 sm:flex-row sm:items-center lg:w-auto lg:max-w-md">
            <label className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.75}
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索项目"
                className="w-full rounded-xl border border-white/10 bg-black/50 py-2.5 pl-10 pr-3 text-sm text-foreground outline-none ring-0 placeholder:text-muted-foreground/70 focus:border-white/25"
              />
            </label>
            <div className="relative shrink-0" ref={sortWrapRef}>
              <button
                type="button"
                onClick={() => setSortOpen((o) => !o)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-left text-sm text-foreground sm:min-w-[140px]"
              >
                <span>{SORT_OPTIONS.find((s) => s.id === sortId)?.label}</span>
                <ChevronDown size={16} className="text-muted-foreground" />
              </button>
              {sortOpen ? (
                <div className="absolute right-0 z-30 mt-1 min-w-full overflow-hidden rounded-xl border border-white/10 bg-muted py-1">
                  {SORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`block w-full px-3 py-2 text-left text-sm hover:bg-white/10 ${
                        sortId === opt.id ? 'text-primary' : 'text-foreground'
                      }`}
                      onClick={() => {
                        setSortId(opt.id);
                        setSortOpen(false);
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <div className="relative flex min-h-[44px] min-w-0 flex-1 items-center gap-1">
            <button
              type="button"
              aria-label="向左滚动分类"
              onClick={() => scrollCats(-1)}
              className="flex size-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-black/40 text-muted-foreground transition hover:border-white/25 hover:text-foreground"
            >
              <ChevronLeft size={18} />
            </button>
            <div
              ref={catScrollRef}
              className="flex min-w-0 flex-1 gap-2 overflow-x-auto scroll-smooth py-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <button
                type="button"
                onClick={() => setActiveCat('all')}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                  activeCat === 'all'
                    ? 'border-primary/40 bg-white/12 text-foreground'
                    : 'border-white/10 bg-black/30 text-muted-foreground hover:border-white/20'
                }`}
              >
                全部
              </button>
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveCat(c.id)}
                  className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                    activeCat === c.id
                      ? 'border-primary/40 bg-white/12 text-foreground'
                      : 'border-white/10 bg-black/30 text-muted-foreground hover:border-white/20'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label="向右滚动分类"
              onClick={() => scrollCats(1)}
              className="flex size-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-black/40 text-muted-foreground transition hover:border-white/25 hover:text-foreground"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        {/* 项目网格；底部锚点进入视口时触发滚动自动加载 */}
        {filtered.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6 xl:grid-cols-4">
              {visibleProjects.map((p) => (
                <article
                  key={p.id}
                  className="group cursor-pointer overflow-hidden rounded-xl bg-black/25 transition duration-300"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-accent">
                    <Image
                      src={p.image}
                      alt=""
                      fill
                      className="object-cover transition duration-500 group-hover:scale-[1.04]"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    />
                  </div>
                  <div className="flex gap-3 p-3.5">
                    <div className="relative size-10 shrink-0 overflow-hidden rounded-full border border-white/10">
                      <Image src={p.authorAvatar} alt="" fill className="object-cover" sizes="40px" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-sm font-semibold text-foreground">{p.title}</h3>
                        <span className="shrink-0 rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {p.tag}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground/90">{p.authorName}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end justify-center gap-1 text-[11px] text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <ThumbsUp size={12} strokeWidth={2} />
                        {p.likes}
                      </span>
                      <span className="flex items-center gap-1">
                        <Eye size={12} strokeWidth={2} />
                        {p.views}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <div
              ref={listFootRef}
              className="pointer-events-none h-1 w-full shrink-0"
              aria-hidden
            />
          </>
        ) : null}

        {filtered.length === 0 ? (
          <p className="mt-8 text-center text-sm text-muted-foreground">没有匹配的项目，试试其它分类或关键词。</p>
        ) : null}

        {showPager ? (
          <div className="flex flex-col items-center gap-2 pt-4">
            {!hasMorePages && !pagingBusy ? (
              <p className="text-center text-xs text-muted-foreground">
                已展示全部 {filtered.length} 个项目
              </p>
            ) : (
              <button
                type="button"
                onClick={() => void appendNextPage('manual')}
                disabled={loadMoreDisabled}
                className="inline-flex min-w-[200px] items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/6 px-6 py-3 text-sm font-medium text-foreground transition hover:border-white/22 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {pagingBusy ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    加载中…
                  </>
                ) : (
                  '加载更多'
                )}
              </button>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
