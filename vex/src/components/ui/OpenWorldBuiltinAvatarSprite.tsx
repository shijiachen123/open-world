'use client';

import {
  OPENWORLD_BUILTIN_AVATAR_COLS,
  OPENWORLD_BUILTIN_AVATAR_COUNT,
  OPENWORLD_BUILTIN_AVATAR_ROWS,
  OPENWORLD_BUILTIN_AVATAR_SPRITE_PATH,
} from '@/lib/avatars/builtin-sprite';
import {cn} from '@/lib/utils';

type Props = {
  index: number;
  className?: string;
  title?: string;
};

/**
 * 注册默认头像雪碧图（5×2）。`index` 为 0–9，与 `registerAvatarStyleIndex` 及 `builtin:n` token 一致。
 */
export function OpenWorldBuiltinAvatarSprite({index, className, title}: Props) {
  const i =
    ((Math.floor(index) % OPENWORLD_BUILTIN_AVATAR_COUNT) + OPENWORLD_BUILTIN_AVATAR_COUNT) %
    OPENWORLD_BUILTIN_AVATAR_COUNT;
  const col = i % OPENWORLD_BUILTIN_AVATAR_COLS;
  const row = Math.floor(i / OPENWORLD_BUILTIN_AVATAR_COLS);
  const posX =
    OPENWORLD_BUILTIN_AVATAR_COLS <= 1 ? 0 : (col / (OPENWORLD_BUILTIN_AVATAR_COLS - 1)) * 100;
  const posY =
    OPENWORLD_BUILTIN_AVATAR_ROWS <= 1 ? 0 : (row / (OPENWORLD_BUILTIN_AVATAR_ROWS - 1)) * 100;

  return (
    <span
      title={title}
      className={cn('inline-block shrink-0 rounded-full bg-muted', className)}
      style={{
        backgroundImage: `url(${OPENWORLD_BUILTIN_AVATAR_SPRITE_PATH})`,
        backgroundSize: `${OPENWORLD_BUILTIN_AVATAR_COLS * 100}% ${OPENWORLD_BUILTIN_AVATAR_ROWS * 100}%`,
        backgroundPosition: `${posX}% ${posY}%`,
        backgroundRepeat: 'no-repeat',
      }}
      aria-hidden={title ? undefined : true}
    />
  );
}
