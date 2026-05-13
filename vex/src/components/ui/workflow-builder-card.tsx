'use client';

import * as React from 'react';
import {AnimatePresence, motion, type Variants} from 'framer-motion';
import {MoreHorizontal} from 'lucide-react';

import {Avatar, AvatarFallback, AvatarImage} from '@/components/ui/avatar';
import {OpenWorldBuiltinAvatarSprite} from '@/components/ui/OpenWorldBuiltinAvatarSprite';
import {Badge} from '@/components/ui/badge';
import {Card} from '@/components/ui/card';
import {parseBuiltinAvatarRef} from '@/lib/avatars/builtin-sprite';
import {cn} from '@/lib/utils';

export interface WorkflowParticipant {
  src: string;
  fallback: string;
}

export interface WorkflowCardAction {
  Icon: React.ElementType;
  bgColor: string;
}

export interface WorkflowBuilderCardProps {
  imageUrl: string;
  status: 'Active' | 'Inactive';
  /** 展示文案（如中文任务状态）；默认与 status 英文一致 */
  statusLabel?: string;
  lastUpdated: string;
  title: string;
  description: string;
  tags: string[];
  participants: WorkflowParticipant[];
  /** 右侧装饰图标；省略或传空数组则不展示 */
  actions?: WorkflowCardAction[];
  /** 卡片底部额外区块（赏金、交付标准、操作按钮等） */
  extension?: React.ReactNode;
  /** 为 false 时取消手型光标（列表内嵌按钮场景） */
  interactive?: boolean;
  className?: string;
}

export function WorkflowBuilderCard({
  imageUrl,
  status,
  statusLabel,
  lastUpdated,
  title,
  description,
  tags,
  participants,
  actions = [],
  extension,
  interactive = true,
  className,
}: WorkflowBuilderCardProps) {
  const [isHovered, setIsHovered] = React.useState(false);
  const label = statusLabel ?? status;

  const detailVariants: Variants = {
    hidden: {opacity: 0, height: 0, marginTop: 0},
    visible: {
      opacity: 1,
      height: 'auto',
      marginTop: '1rem',
      transition: {duration: 0.3, ease: [0.42, 0, 0.58, 1] as const},
    },
  };

  return (
    <motion.div
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      whileHover={{y: -6}}
      transition={{duration: 0.3, ease: [0.25, 1, 0.5, 1]}}
      className={cn('w-full max-w-sm', interactive && 'cursor-pointer', className)}
    >
      <Card className="overflow-hidden rounded-xl shadow-md transition-shadow duration-300 hover:shadow-xl">
        <div className="relative h-36 w-full">
          {/* eslint-disable-next-line @next/next/no-img-element -- 外部任务封面 URL */}
          <img src={imageUrl} alt={title} className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
        </div>

        <div className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex flex-col">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>{lastUpdated}</span>
                <span aria-hidden>•</span>
                <div className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      'h-2 w-2 shrink-0 rounded-full',
                      status === 'Active' ? 'bg-green-500' : 'bg-red-500',
                    )}
                    aria-hidden
                  />
                  <span>{label}</span>
                </div>
              </div>
              <h3 className="mt-1 line-clamp-2 text-lg font-semibold leading-snug text-card-foreground">{title}</h3>
            </div>
            <button
              type="button"
              aria-label="更多"
              className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
            >
              <MoreHorizontal size={20} />
            </button>
          </div>

          <AnimatePresence>
            {isHovered ? (
              <motion.div
                key="details"
                initial="hidden"
                animate="visible"
                exit="hidden"
                variants={detailVariants}
                className="overflow-hidden"
              >
                <p className="text-sm text-muted-foreground">{description}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {tags.map((tag) => (
                    <Badge key={tag} variant="secondary">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {(participants.length > 0 || actions.length > 0) ? (
          <div
            className={cn(
              'flex items-center p-4 pt-0',
              actions.length > 0 ? 'justify-between' : 'justify-start',
            )}
          >
            {participants.length > 0 ? (
              <div className="flex -space-x-2">
                {participants.map((user, index) => {
                  const bi = parseBuiltinAvatarRef(user.src);
                  return (
                    <Avatar key={`${user.fallback}-${index}`} className="h-7 w-7 ring-0 ring-offset-0">
                      {bi != null ? (
                        <AvatarFallback className="overflow-hidden rounded-full bg-transparent p-0">
                          <OpenWorldBuiltinAvatarSprite index={bi} className="size-full" />
                        </AvatarFallback>
                      ) : (
                        <>
                          <AvatarImage src={user.src} alt="" />
                          <AvatarFallback className="text-[10px]">{user.fallback}</AvatarFallback>
                        </>
                      )}
                    </Avatar>
                  );
                })}
              </div>
            ) : (
              <span />
            )}
            {actions.length > 0 ? (
              <div className="flex items-center -space-x-2">
                {actions.map(({Icon, bgColor}, index) => (
                  <div
                    key={index}
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-full text-white ring-0',
                      bgColor,
                    )}
                  >
                    <Icon size={14} aria-hidden />
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {extension ? (
          <div className="px-4 py-3 text-xs text-muted-foreground">{extension}</div>
        ) : null}
      </Card>
    </motion.div>
  );
}
