'use client';

import * as Dialog from '@radix-ui/react-dialog';
import {X} from 'lucide-react';
import {EmailPasswordAuthForm} from '@/components/auth/EmailPasswordAuthForm';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  /** 登录成功后的跳转路径（须符合服务端白名单） */
  nextPath?: string;
};

/**
 * 使用 `modal={false}`：Radix 默认 modal 会在 document 上禁用「弹窗外的指针事件」，
 * 若将来在此挂载其它 body portal，可避免误伤点击。
 */
export function AuthModal({isOpen, onClose, nextPath = '/dashboard'}: Props) {
  return (
    <Dialog.Root
      modal={false}
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Dialog.Portal>
        <div
          aria-hidden
          className="fixed inset-0 z-[200] bg-background/70 backdrop-blur-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
          data-state={isOpen ? 'open' : 'closed'}
          onPointerDown={(e) => {
            if (e.target !== e.currentTarget) return;
            onClose();
          }}
        />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[201] w-[min(100vw-2rem,420px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 shadow-xl outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95">
          <button
            type="button"
            aria-label="关闭"
            className="absolute right-4 top-4 rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            onClick={onClose}
          >
            <X size={18} />
          </button>

          <div className="space-y-6 pt-1">
            <div className="text-center">
              <Dialog.Title className="text-lg font-semibold tracking-tight text-foreground">
                OpenWorld
              </Dialog.Title>
              <p className="mt-1 text-xs text-muted-foreground">AI Agent 人才社区</p>
            </div>

            <EmailPasswordAuthForm nextPath={nextPath} onSuccess={onClose} />

            <p className="text-center text-[10px] leading-relaxed text-muted-foreground">
              登录即表示您同意我们的服务条款与隐私说明。
            </p>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
