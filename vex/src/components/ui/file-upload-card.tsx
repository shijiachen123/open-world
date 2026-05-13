'use client';

import {AnimatePresence, motion} from 'framer-motion';
import {CheckCircle2, Trash2, UploadCloud, X} from 'lucide-react';
import * as React from 'react';
import {Button} from '@/components/ui/button';
import {Progress} from '@/components/ui/progress';
import {cn} from '@/lib/utils';

export interface UploadedFile {
  id: string;
  file: File;
  progress: number;
  status: 'uploading' | 'completed' | 'error';
}

export interface FileUploadCardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {
  files: UploadedFile[];
  onFilesChange: (files: File[]) => void;
  onFileRemove: (id: string) => void;
  onClose?: () => void;
  disabled?: boolean;
  /** input[type=file] accept */
  accept?: string;
  multiple?: boolean;
  maxFiles?: number;
  title?: string;
  subtitle?: string;
  formatsHint?: string;
  browseLabel?: string;
  /** 表单内紧凑排版 */
  compact?: boolean;
}

export const FileUploadCard = React.forwardRef<HTMLDivElement, FileUploadCardProps>(
  (
    {
      className,
      files = [],
      onFilesChange,
      onFileRemove,
      onClose,
      disabled = false,
      accept,
      multiple = false,
      maxFiles = 8,
      title = '上传文件',
      subtitle = '选择文件或拖拽到此处（本地模拟上传进度）',
      formatsHint = 'JPEG、PNG、WebP、PDF、MP4 等，建议 ≤ 50MB。',
      browseLabel = '浏览文件',
      compact = false,
      ...props
    },
    ref,
  ) => {
    const [isDragging, setIsDragging] = React.useState(false);
    const fileInputRef = React.useRef<HTMLInputElement>(null);

    const mergeFiles = (incoming: File[]) => {
      const slice = incoming.slice(0, Math.max(1, maxFiles));
      if (!multiple) {
        onFilesChange(slice.slice(0, 1));
        return;
      }
      onFilesChange(slice);
    };

    const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (!disabled) setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      if (disabled) return;
      const dropped = Array.from(e.dataTransfer.files);
      if (dropped.length > 0) mergeFiles(dropped);
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
      const selected = Array.from(e.target.files || []);
      e.target.value = '';
      if (selected.length > 0) mergeFiles(selected);
    };

    const triggerFileSelect = () => {
      if (!disabled) fileInputRef.current?.click();
    };

    const formatFileSize = (bytes: number) => {
      if (bytes === 0) return '0 KB';
      const k = 1024;
      const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
      const i = Math.floor(Math.log(bytes) / Math.log(k));
      return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
    };

    const fileItemVariants = {
      hidden: {opacity: 0, x: -12},
      visible: {opacity: 1, x: 0},
      exit: {opacity: 0, x: -10},
    };

    const pad = compact ? 'p-4' : 'p-6';

    return (
      // 外层不用 motion.div，避免原生拖拽事件类型与 framer-motion 的 onDrag 手势冲突
      <div
        ref={ref}
        className={cn(
          'w-full rounded-xl border border-border bg-background shadow-sm',
          disabled && 'pointer-events-none opacity-55',
          className,
        )}
        {...props}
      >
        <div className={pad}>
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted">
                <UploadCloud className="h-5 w-5 text-muted-foreground" />
              </div>
              <div className="min-w-0">
                <h3 className={cn('font-semibold text-foreground', compact ? 'text-base' : 'text-lg')}>{title}</h3>
                <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">{subtitle}</p>
              </div>
            </div>
            {onClose ? (
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 rounded-full" type="button" onClick={onClose}>
                <X className="h-4 w-4" />
              </Button>
            ) : null}
          </div>

          <div
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onClick={triggerFileSelect}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (disabled) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                triggerFileSelect();
              }
            }}
            className={cn(
              'mt-4 flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition-colors duration-200 sm:p-8',
              compact && 'mt-3 p-4 sm:p-5',
              isDragging ? 'border-primary bg-primary/10' : 'border-muted-foreground/25 hover:border-primary/45',
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple={multiple}
              accept={accept}
              className="hidden"
              disabled={disabled}
              onChange={handleFileSelect}
            />
            <UploadCloud className="mb-3 h-9 w-9 text-muted-foreground sm:h-10 sm:w-10" />
            <p className="text-sm font-semibold text-foreground">点击选择或拖拽文件到此处</p>
            <p className="mt-1 text-[11px] text-muted-foreground sm:text-xs">{formatsHint}</p>
            <Button variant="outline" size="sm" className="pointer-events-none mt-3" type="button">
              {browseLabel}
            </Button>
          </div>
        </div>

        {files.length > 0 ? (
          <div className={cn('border-t border-border', pad)}>
            <ul className="space-y-3">
              <AnimatePresence initial={false}>
                {files.map((file) => (
                  <motion.li
                    key={file.id}
                    variants={fileItemVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    layout
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted text-[10px] font-bold uppercase text-muted-foreground">
                        {file.file.type.split('/')[1]?.substring(0, 3) || 'FILE'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{file.file.name}</p>
                        <div className="text-xs text-muted-foreground">
                          {file.status === 'uploading' ? (
                            <span>
                              {formatFileSize((file.file.size * file.progress) / 100)} / {formatFileSize(file.file.size)}
                            </span>
                          ) : (
                            <span>{formatFileSize(file.file.size)}</span>
                          )}
                          <span className="mx-1">•</span>
                          <span
                            className={cn(
                              file.status === 'uploading' && 'text-primary',
                              file.status === 'completed' && 'text-emerald-500',
                              file.status === 'error' && 'text-destructive',
                            )}
                          >
                            {file.status === 'uploading' ? '上传中…' : file.status === 'completed' ? '已完成' : '失败'}
                          </span>
                        </div>
                        {file.status === 'uploading' ? <Progress value={file.progress} className="mt-1 h-1.5" /> : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {file.status === 'completed' ? <CheckCircle2 className="h-5 w-5 text-emerald-500" /> : null}
                      <Button
                        variant="ghost"
                        size="icon"
                        type="button"
                        className="h-8 w-8 rounded-full"
                        onClick={(e) => {
                          e.stopPropagation();
                          onFileRemove(file.id);
                        }}
                      >
                        {file.status === 'completed' ? <Trash2 className="h-4 w-4" /> : <X className="h-4 w-4" />}
                      </Button>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </div>
        ) : null}
      </div>
    );
  },
);

FileUploadCard.displayName = 'FileUploadCard';
