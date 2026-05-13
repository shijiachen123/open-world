'use client';

import {motion} from 'framer-motion';
import {X} from 'lucide-react';
import * as React from 'react';
import {useEffect, useRef} from 'react';
import {cn} from '@/lib/utils';

export type Tag = {
  id: string;
  label: string;
};

export interface TagInputProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {
  options: Tag[];
  value: Tag[];
  onChange: (tags: Tag[]) => void;
  /** 最多可选标签数，默认 5 */
  maxTags?: number;
  /** 隐藏内置标题（表单自带 legend 时用） */
  hideHeading?: boolean;
  disabled?: boolean;
}

function normKey(s: string): string {
  return s.trim().toLowerCase();
}

/** 与备选 id / 展示文案不一致时（如 rag vs RAG）仍视为同一标签 */
export function sameLogicalTag(a: Tag, b: Tag): boolean {
  if (a.id === b.id) return true;
  if (normKey(a.label) === normKey(b.label)) return true;
  if (normKey(a.id) === normKey(b.id)) return true;
  if (normKey(a.id) === normKey(b.label)) return true;
  if (normKey(b.id) === normKey(a.label)) return true;
  return false;
}

const TagInput = React.forwardRef<HTMLDivElement, TagInputProps>(
  ({options, value, onChange, className, maxTags = 5, hideHeading = false, disabled = false, ...props}, ref) => {
    const selectedsContainerRef = useRef<HTMLDivElement>(null);

    const removeTag = (tagToRemove: Tag) => {
      if (disabled) return;
      onChange(value.filter((tag) => !sameLogicalTag(tag, tagToRemove)));
    };

    const addTag = (tagToAdd: Tag) => {
      if (disabled) return;
      if (value.length >= maxTags) return;
      if (value.some((t) => sameLogicalTag(t, tagToAdd))) return;
      onChange([...value, tagToAdd]);
    };

    useEffect(() => {
      if (selectedsContainerRef.current) {
        selectedsContainerRef.current.scrollTo({
          left: selectedsContainerRef.current.scrollWidth,
          behavior: 'smooth',
        });
      }
    }, [value]);

    const unselectedTags = options.filter((opt) => !value.some((selected) => sameLogicalTag(selected, opt)));

    const atLimit = value.length >= maxTags;

    return (
      <div ref={ref} className={cn('w-full', disabled && 'pointer-events-none opacity-60', className)} {...props}>
        {!hideHeading ? (
          <motion.h2 layout className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Tags
          </motion.h2>
        ) : null}

        <motion.div
          layout
          className={cn(
            'mt-1 flex min-h-9 w-full items-center gap-1 overflow-x-auto rounded-lg bg-muted px-1.5 py-1 ring-1 ring-border/80 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
            hideHeading && 'mt-0',
          )}
          ref={selectedsContainerRef}
        >
          {value.length === 0 ? (
            <span className="px-1 py-0.5 text-[11px] text-muted-foreground">点击下方备选标签添加（最多 {maxTags} 个）</span>
          ) : null}
          {value.map((tag) => (
            <motion.div
              key={tag.id}
              layoutId={`tag-${tag.id}`}
              className="flex shrink-0 items-center gap-0.5 rounded-md bg-card py-0.5 pl-2 pr-0.5 ring-1 ring-border/70"
            >
              <motion.span layoutId={`tag-${tag.id}-label`} className="text-xs font-medium text-foreground">
                {tag.label}
              </motion.span>
              <button
                type="button"
                disabled={disabled}
                onClick={() => removeTag(tag)}
                className="rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none"
                aria-label={`移除 ${tag.label}`}
              >
                <X className="size-3.5 shrink-0" strokeWidth={2} />
              </button>
            </motion.div>
          ))}
        </motion.div>

        {unselectedTags.length > 0 ? (
          <motion.div layout className="mt-2 rounded-lg bg-muted/50 p-1.5 ring-1 ring-border/60">
            <motion.div className="flex flex-wrap gap-1.5">
              {unselectedTags.map((tag) => (
                <motion.button
                  key={tag.id}
                  type="button"
                  layoutId={`tag-${tag.id}`}
                  disabled={disabled || atLimit}
                  onClick={() => addTag(tag)}
                  className={cn(
                    'shrink-0 rounded-md px-2 py-1 text-xs font-medium ring-1 transition-colors',
                    atLimit
                      ? 'cursor-not-allowed bg-muted text-muted-foreground ring-border/40'
                      : 'bg-secondary/70 text-secondary-foreground ring-border/50 hover:bg-secondary hover:text-secondary-foreground',
                  )}
                >
                  <motion.span layoutId={`tag-${tag.id}-label`}>{tag.label}</motion.span>
                </motion.button>
              ))}
            </motion.div>
          </motion.div>
        ) : null}
      </div>
    );
  },
);

TagInput.displayName = 'TagInput';

export {TagInput};
