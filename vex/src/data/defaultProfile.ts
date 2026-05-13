import type {DeveloperProfile, ProfileBannerMode} from '../types/openworld';

/** 本地 / 合并字段时的空壳默认值（非「演示大段文案」模板） */
export const EMPTY_DEVELOPER_PROFILE: DeveloperProfile = {
  displayName: '',
  handle: '',
  headline: '',
  techStacks: [],
  hackathonWins: '',
  bio: '',
  portfolioLinks: [],
  completedCount: 0,
  rating: 0,
  ratingCount: 0,
  location: '',
  highlights: [],
  bannerMode: 'gradient',
  bannerSolidColor: '#1a1a1a',
  bannerImageUrl: null,
  profileAvatarUrl: null,
};

/**
 * 仅用于营销页、种子数据等需要「写满示例」的场景；新用户注册请勿使用。
 * @deprecated 新用户请用 createNewUserDeveloperProfile
 */
export const DEFAULT_PROFILE: DeveloperProfile = {
  displayName: '陈墨',
  handle: 'marcus-chen',
  headline: '前端与动效 · 人才社区体验',
  techStacks: ['React', 'Motion', 'Tailwind', 'Design systems'],
  hackathonWins: '2025 MagVerse 春季黑客松 · 二等奖',
  bio: '把复杂流程做成「一眼能懂」的界面；擅长 Dribbble 级落地与无障碍。',
  portfolioLinks: ['https://github.com/example'],
  completedCount: 142,
  rating: 4.8,
  ratingCount: 51,
  location: '深圳',
  highlights: ['设计系统共建', 'WCAG 实践', '3 次社区黑客松评委'],
  bannerMode: 'gradient',
  bannerSolidColor: '#1a1a1a',
  bannerImageUrl: null,
  profileAvatarUrl: null,
};

const SYL1 = ['星', '云', '路', '野', '空', '墨', '行', '知', '启', '码', '澜', '森'] as const;
const SYL2 = ['客', '匠', '手', '兔', '舟', '鸟', '者', '徒', '团', '屋', '集', '光'] as const;

/** 新用户展示名：两音节 + 五位随机数，避免与「陈墨」等固定模板混淆 */
export function randomNewUserDisplayName(): string {
  const a = SYL1[Math.floor(Math.random() * SYL1.length)];
  const b = SYL2[Math.floor(Math.random() * SYL2.length)];
  const n = Math.floor(Math.random() * 90000) + 10000;
  return `${a}${b}·${n}`;
}

function randomHandleSuffix(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
      return crypto.randomUUID().replace(/-/g, '').slice(0, 10);
    }
  } catch {
    /* ignore */
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * 注册成功 / 首次写入云端偏好：随机昵称、唯一 handle、其余字段为空；默认头像套系 0–9。
 */
export function createNewUserDeveloperProfile(opts?: {
  registerAvatarStyleIndex?: number;
}): DeveloperProfile {
  const idx =
    typeof opts?.registerAvatarStyleIndex === 'number' &&
    Number.isInteger(opts.registerAvatarStyleIndex) &&
    opts.registerAvatarStyleIndex >= 0 &&
    opts.registerAvatarStyleIndex < 10
      ? opts.registerAvatarStyleIndex
      : Math.floor(Math.random() * 10);

  return {
    displayName: randomNewUserDisplayName(),
    handle: `dev-${randomHandleSuffix()}`,
    headline: '',
    techStacks: [],
    hackathonWins: '',
    bio: '',
    portfolioLinks: [],
    completedCount: 0,
    rating: 0,
    ratingCount: 0,
    location: '',
    highlights: [],
    bannerMode: 'gradient',
    bannerSolidColor: '#1a1a1a',
    bannerImageUrl: null,
    profileAvatarUrl: null,
    registerAvatarStyleIndex: idx,
  };
}

function isBannerMode(x: unknown): x is ProfileBannerMode {
  return x === 'gradient' || x === 'solid' || x === 'image';
}

/** 合并旧版 localStorage / Supabase JSON 与空壳默认值；缺省时为「无」，不再套用陈墨等演示模板 */
export function normalizeDeveloperProfile(raw: unknown): DeveloperProfile {
  const b = {...EMPTY_DEVELOPER_PROFILE};
  if (!raw || typeof raw !== 'object') return {...b, displayName: '未命名', handle: 'local-user'};
  const o = raw as Record<string, unknown>;

  const str = (k: string, fb: string) => (typeof o[k] === 'string' ? (o[k] as string) : fb);
  const num = (k: string, fb: number) =>
    typeof o[k] === 'number' && Number.isFinite(o[k] as number) ? (o[k] as number) : fb;
  const strArr = (k: string, fb: string[]) =>
    Array.isArray(o[k]) ? (o[k] as unknown[]).filter((x): x is string => typeof x === 'string') : fb;
  const strList = (k: string, fb: string[]) => {
    if (!Array.isArray(o[k])) return fb;
    return (o[k] as unknown[])
      .filter((x): x is string => typeof x === 'string')
      .map((s) => s.trim())
      .filter(Boolean);
  };

  const displayNameRaw = str('displayName', b.displayName).trim();
  const displayName = displayNameRaw || b.displayName.trim() || '未命名';

  let handle = str('handle', b.handle).replace(/^@+/, '').replace(/\s+/g, '-').toLowerCase();
  if (!handle) handle = b.handle.replace(/^@+/, '').replace(/\s+/g, '-').toLowerCase();
  if (!handle) handle = 'local-user';

  const out: DeveloperProfile = {
    displayName,
    handle,
    headline: str('headline', b.headline).trim(),
    techStacks: Array.isArray(o.techStacks) ? strList('techStacks', b.techStacks) : [...b.techStacks],
    hackathonWins: str('hackathonWins', b.hackathonWins).trim(),
    bio: str('bio', b.bio).trim(),
    portfolioLinks: strArr('portfolioLinks', b.portfolioLinks).filter(Boolean),
    completedCount: Math.max(0, Math.round(num('completedCount', b.completedCount))),
    rating: Math.min(5, Math.max(0, num('rating', b.rating))),
    ratingCount: Math.max(0, Math.round(num('ratingCount', b.ratingCount))),
    location: str('location', b.location).trim(),
    highlights: Array.isArray(o.highlights)
      ? strList('highlights', b.highlights)
      : [...b.highlights],
    bannerMode: isBannerMode(o.bannerMode) ? o.bannerMode : b.bannerMode,
    bannerSolidColor: /^#[0-9a-fA-F]{3,8}$/.test(str('bannerSolidColor', b.bannerSolidColor))
      ? str('bannerSolidColor', b.bannerSolidColor)
      : b.bannerSolidColor,
    bannerImageUrl:
      typeof o.bannerImageUrl === 'string' && o.bannerImageUrl.length > 0 ? o.bannerImageUrl : null,
    profileAvatarUrl:
      typeof o.profileAvatarUrl === 'string' && o.profileAvatarUrl.length > 0
        ? o.profileAvatarUrl
        : null,
  };

  const rip = o.registerAvatarStyleIndex;
  if (typeof rip === 'number' && Number.isInteger(rip) && rip >= 0 && rip < 10) {
    out.registerAvatarStyleIndex = rip;
  }

  if (!Array.isArray(out.techStacks)) out.techStacks = [];
  if (!Array.isArray(out.highlights)) out.highlights = [];
  if (!Array.isArray(out.portfolioLinks)) out.portfolioLinks = [];

  return out;
}
