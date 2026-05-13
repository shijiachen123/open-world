'use client';

import type {User} from '@supabase/supabase-js';
import {MapPin, Pencil, Star} from 'lucide-react';
import {useCallback, useEffect, useMemo, useState} from 'react';

import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {OpenWorldBuiltinAvatarSprite} from '@/components/ui/OpenWorldBuiltinAvatarSprite';
import {useOpenWorld} from '@/context/OpenWorldContext';
import {normalizeDeveloperProfile} from '@/data/defaultProfile';
import {resolveDeveloperProfileAvatar} from '@/lib/avatars/resolve-openworld-avatar';
import {formatUserProfile} from '@/lib/auth/getProfile';
import {readImageFileAsDataUrl} from '@/lib/profileImage';
import {ROLE_LABEL} from '@/lib/labels';
import {cn} from '@/lib/utils';
import type {DeveloperProfile, ProfileBannerMode, UserRole} from '@/types/openworld';

/** 编辑模式下可改字段：白描边提示可编辑区域 */
const EDIT_FIELD =
  'w-full min-w-0 rounded-lg border-2 border-white/90 bg-background/90 px-3 py-2 text-sm text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-white focus-visible:ring-2 focus-visible:ring-white/50';

type Props = {
  sessionUser: User;
  demoRole: UserRole;
};

function ProfileBanner({p}: {p: DeveloperProfile}) {
  if (p.bannerMode === 'solid') {
    return <div className="h-36 md:h-44" style={{backgroundColor: p.bannerSolidColor}} />;
  }
  if (p.bannerMode === 'image' && p.bannerImageUrl) {
    return (
      <div
        className="h-36 bg-muted bg-cover bg-center md:h-44"
        style={{backgroundImage: `url(${p.bannerImageUrl})`}}
      />
    );
  }
  return <div className="h-36 bg-gradient-to-br from-primary/20 via-muted to-muted md:h-44" />;
}

export default function UserProfilePage({sessionUser, demoRole}: Props) {
  const {profile, saveProfile} = useOpenWorld();
  const auth = formatUserProfile(sessionUser);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<DeveloperProfile>(() => normalizeDeveloperProfile(profile));
  const [fileHint, setFileHint] = useState<string | null>(null);

  useEffect(() => {
    if (!editing) setDraft(normalizeDeveloperProfile(profile));
  }, [profile, editing]);

  const display = useMemo(
    () => normalizeDeveloperProfile(editing ? draft : profile),
    [editing, draft, profile],
  );

  const openEdit = useCallback(() => {
    setDraft(normalizeDeveloperProfile(profile));
    setFileHint(null);
    setEditing(true);
  }, [profile]);

  const cancelEdit = useCallback(() => {
    setEditing(false);
    setDraft(normalizeDeveloperProfile(profile));
    setFileHint(null);
  }, [profile]);

  const onSave = useCallback(() => {
    saveProfile(normalizeDeveloperProfile(draft));
    setEditing(false);
    setFileHint(null);
  }, [draft, saveProfile]);

  const onBannerFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const url = await readImageFileAsDataUrl(f);
      setDraft((d) => ({...d, bannerMode: 'image', bannerImageUrl: url}));
      setFileHint(null);
    } catch (err) {
      setFileHint(err instanceof Error ? err.message : '上传失败');
    }
  };

  const onAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const url = await readImageFileAsDataUrl(f);
      setDraft((d) => ({...d, profileAvatarUrl: url}));
      setFileHint(null);
    } catch (err) {
      setFileHint(err instanceof Error ? err.message : '上传失败');
    }
  };

  const activeProfile = editing ? draft : display;
  const avatarResolved = resolveDeveloperProfileAvatar(
    activeProfile,
    sessionUser.id,
    auth.avatarUrl,
  );

  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          公开主页 · 与当前登录账号对应；人才档案在您保存后会同步到 Supabase（表{' '}
          <span className="font-mono text-xs">openworld_user_prefs</span>
          ），换设备用同一账号登录可恢复。未登录仅在浏览器本地演示时才会把档案存在本机。
        </p>
        {editing ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={cancelEdit}>
              取消
            </Button>
            <Button type="button" size="sm" onClick={onSave}>
              保存
            </Button>
          </div>
        ) : (
          <Button type="button" variant="secondary" size="sm" onClick={openEdit} className="gap-1.5">
            <Pencil className="size-3.5" aria-hidden />
            编辑资料
          </Button>
        )}
      </div>

      {fileHint && editing ? (
        <p className="text-sm text-destructive">{fileHint}</p>
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-border bg-card/50 shadow-sm ring-1 ring-border/50">
        <div className="relative">
          <ProfileBanner p={display} />
          {editing ? (
            <div className="absolute inset-x-0 bottom-0 border-t border-white/20 bg-black/55 px-3 py-2.5 backdrop-blur-sm md:px-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-medium uppercase tracking-wide text-white/70">顶部背景</span>
                {(
                  [
                    {id: 'gradient' as const, label: '渐变'},
                    {id: 'solid' as const, label: '纯色'},
                    {id: 'image' as const, label: '图片'},
                  ] satisfies {id: ProfileBannerMode; label: string}[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDraft((d) => ({...d, bannerMode: opt.id}))}
                    className={cn(
                      'rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
                      draft.bannerMode === opt.id
                        ? 'border-white bg-white/20 text-white'
                        : 'border-white/30 text-white/80 hover:border-white/60 hover:bg-white/10',
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
                {draft.bannerMode === 'solid' ? (
                  <>
                    <input
                      type="color"
                      value={draft.bannerSolidColor.match(/^#/) ? draft.bannerSolidColor : '#1a1a1a'}
                      onChange={(e) => setDraft((d) => ({...d, bannerSolidColor: e.target.value}))}
                      className="h-8 w-12 cursor-pointer rounded border-2 border-white/80 bg-transparent"
                      aria-label="选择颜色"
                    />
                    <input
                      value={draft.bannerSolidColor}
                      onChange={(e) => setDraft((d) => ({...d, bannerSolidColor: e.target.value}))}
                      placeholder="#1a1a1a"
                      className="w-28 rounded-md border-2 border-white/90 bg-black/40 px-2 py-1 font-mono text-[11px] text-white outline-none focus-visible:ring-2 focus-visible:ring-white/50"
                    />
                  </>
                ) : null}
                {draft.bannerMode === 'image' ? (
                  <>
                    <label className="cursor-pointer">
                      <span className="inline-flex rounded-md border-2 border-white/90 bg-white/10 px-2 py-1 text-[11px] font-medium text-white hover:bg-white/20">
                        上传背景
                      </span>
                      <input type="file" accept="image/*" className="sr-only" onChange={onBannerFile} />
                    </label>
                    {draft.bannerImageUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({
                            ...d,
                            bannerImageUrl: null,
                            bannerMode: 'gradient',
                          }))
                        }
                        className="text-[11px] text-white/80 underline underline-offset-2 hover:text-white"
                      >
                        清除图片
                      </button>
                    ) : null}
                  </>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
        <div className="relative px-5 pb-8 pt-0 md:px-10">
          <div className="-mt-16 flex flex-col gap-6 md:-mt-20 md:flex-row md:items-end md:gap-8">
            <div className="flex shrink-0 flex-col items-start gap-2">
              <div
                className={cn(
                  'relative size-28 shrink-0 overflow-hidden rounded-2xl border-4 border-card bg-muted shadow-md ring-1 ring-border md:size-32',
                  editing && 'ring-2 ring-white ring-offset-2 ring-offset-card',
                )}
              >
                {avatarResolved.kind === 'image' ? (
                  // eslint-disable-next-line @next/next/no-img-element -- data URL / 任意 OAuth 头像域名
                  <img src={avatarResolved.src} alt="" className="size-full object-cover" />
                ) : (
                  <OpenWorldBuiltinAvatarSprite index={avatarResolved.index} className="size-full" />
                )}
                {editing ? (
                  <label className="absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-1 bg-black/50 text-center text-[10px] font-medium text-white opacity-0 transition-opacity hover:opacity-100">
                    <span>更换头像</span>
                    <input type="file" accept="image/*" className="sr-only" onChange={onAvatarFile} />
                  </label>
                ) : null}
              </div>
              {editing && draft.profileAvatarUrl ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="border-2 border-white/80 bg-background/95 text-xs"
                  onClick={() => setDraft((d) => ({...d, profileAvatarUrl: null}))}
                >
                  用登录头像
                </Button>
              ) : null}
            </div>
            <div className="min-w-0 flex-1 space-y-2 pb-1 pt-2 md:pt-0">
              {editing ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
                  <label className="min-w-0 flex-1 sm:max-w-[14rem]">
                    <span className="sr-only">显示名</span>
                    <input
                      value={draft.displayName}
                      onChange={(e) => setDraft((d) => ({...d, displayName: e.target.value}))}
                      className={EDIT_FIELD}
                      placeholder="显示名"
                    />
                  </label>
                  <label className="flex min-w-0 items-center gap-1 sm:max-w-[16rem]">
                    <span className="shrink-0 font-mono text-sm text-muted-foreground">@</span>
                    <input
                      value={draft.handle}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          handle: e.target.value.replace(/^@+/, '').replace(/\s+/g, '-'),
                        }))
                      }
                      className={cn(EDIT_FIELD, 'font-mono')}
                      placeholder="handle"
                      aria-label="用户名 handle"
                    />
                  </label>
                </div>
              ) : (
                <div className="flex flex-wrap items-baseline gap-2 gap-y-1">
                  <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{display.displayName}</h1>
                  <span className="font-mono text-sm text-muted-foreground">@{display.handle}</span>
                </div>
              )}
              {editing ? (
                <label className="block">
                  <span className="sr-only">一句话介绍</span>
                  <input
                    value={draft.headline}
                    onChange={(e) => setDraft((d) => ({...d, headline: e.target.value}))}
                    className={EDIT_FIELD}
                    placeholder="一句话介绍"
                  />
                </label>
              ) : (
                <p className="text-sm text-muted-foreground md:text-base">{display.headline}</p>
              )}
              {editing ? (
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex min-w-[5.5rem] flex-1 flex-col gap-1 sm:min-w-0 sm:max-w-[6rem]">
                    <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      评分
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      max={5}
                      value={draft.rating}
                      onChange={(e) =>
                        setDraft((d) => ({...d, rating: Number.parseFloat(e.target.value) || 0}))
                      }
                      className={EDIT_FIELD}
                    />
                  </label>
                  <label className="inline-flex min-w-[5.5rem] flex-1 flex-col gap-1 sm:min-w-0 sm:max-w-[6rem]">
                    <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      评价数
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={draft.ratingCount}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          ratingCount: Math.max(0, Math.round(Number(e.target.value) || 0)),
                        }))
                      }
                      className={EDIT_FIELD}
                    />
                  </label>
                  <label className="inline-flex min-w-[5.5rem] flex-1 flex-col gap-1 sm:min-w-0 sm:max-w-[6rem]">
                    <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      完成任务
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={draft.completedCount}
                      onChange={(e) =>
                        setDraft((d) => ({
                          ...d,
                          completedCount: Math.max(0, Math.round(Number(e.target.value) || 0)),
                        }))
                      }
                      className={EDIT_FIELD}
                    />
                  </label>
                  <label className="min-w-[8rem] flex-1 basis-full sm:basis-auto sm:max-w-[14rem]">
                    <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      城市 / 地区
                    </span>
                    <input
                      value={draft.location}
                      onChange={(e) => setDraft((d) => ({...d, location: e.target.value}))}
                      className={cn(EDIT_FIELD, 'mt-1')}
                      placeholder="城市或地区"
                    />
                  </label>
                </div>
              ) : (
                <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                    <Star className="size-4 shrink-0 fill-current" aria-hidden />
                    <span className="tabular-nums">{display.rating.toFixed(1)}</span>
                    <span>· {display.ratingCount} 条评价</span>
                  </span>
                  <span>
                    完成任务{' '}
                    <strong className="text-foreground tabular-nums">{display.completedCount}</strong>
                  </span>
                  {display.location ? (
                    <span className="flex items-center gap-1">
                      <MapPin className="size-4 shrink-0" aria-hidden />
                      {display.location}
                    </span>
                  ) : null}
                </div>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <Badge variant="secondary">{ROLE_LABEL[demoRole]}</Badge>
                {auth.authMethod === 'wallet' ? (
                  <Badge variant="outline" className="font-mono text-xs">
                    {auth.walletAddress}
                  </Badge>
                ) : auth.email ? (
                  <Badge variant="outline" className="text-xs">
                    {auth.email}
                  </Badge>
                ) : null}
              </div>
            </div>
          </div>

          <div className="mt-8 space-y-6 border-t border-border/60 pt-8">
            <div>
              <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">关于</h2>
              {editing ? (
                <textarea
                  rows={4}
                  value={draft.bio}
                  onChange={(e) => setDraft((d) => ({...d, bio: e.target.value}))}
                  className={cn(EDIT_FIELD, 'mt-2 min-h-[6rem] resize-y')}
                  placeholder="介绍一下自己…"
                />
              ) : (
                <p className="mt-2 text-sm leading-relaxed text-foreground/90">{display.bio}</p>
              )}
            </div>
            <div>
              <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">技能</h2>
              {editing ? (
                <input
                  value={(draft.techStacks ?? []).join('，')}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      techStacks: e.target.value
                        .split(/[,，]/)
                        .map((s) => s.trim())
                        .filter(Boolean),
                    }))
                  }
                  className={cn(EDIT_FIELD, 'mt-2')}
                  placeholder="用逗号分隔，如 React，TypeScript"
                />
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {display.techStacks.map((s) => (
                    <Badge key={s} variant="secondary">
                      {s}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
            <div>
              <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">亮点</h2>
              {editing ? (
                <textarea
                  rows={4}
                  value={(draft.highlights ?? []).join('\n')}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      highlights: e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    }))
                  }
                  className={cn(EDIT_FIELD, 'mt-2 min-h-[5.5rem] resize-y font-mono text-[13px]')}
                  placeholder="每行一条"
                />
              ) : display.highlights.length > 0 ? (
                <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-foreground/90">
                  {display.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">暂无</p>
              )}
            </div>
            {editing || display.hackathonWins ? (
              <div>
                <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
                  黑客松与荣誉
                </h2>
                {editing ? (
                  <input
                    value={draft.hackathonWins}
                    onChange={(e) => setDraft((d) => ({...d, hackathonWins: e.target.value}))}
                    className={cn(EDIT_FIELD, 'mt-2')}
                    placeholder="可选"
                  />
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">{display.hackathonWins}</p>
                )}
              </div>
            ) : null}
            {editing || profile.portfolioLinks.length > 0 ? (
              <div>
                <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">作品链接</h2>
                {editing ? (
                  <textarea
                    rows={3}
                    value={(draft.portfolioLinks ?? []).join('\n')}
                    onChange={(e) =>
                      setDraft((d) => ({
                        ...d,
                        portfolioLinks: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean),
                      }))
                    }
                    className={cn(EDIT_FIELD, 'mt-2 min-h-[4.5rem] resize-y font-mono text-[13px]')}
                    placeholder="每行一个 URL"
                  />
                ) : (
                  <ul className="mt-2 space-y-2 text-sm">
                    {profile.portfolioLinks.map((url) => (
                      <li key={url}>
                        <a
                          href={url}
                          className="text-primary hover:underline"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {url}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </section>
    </div>
  );
}
