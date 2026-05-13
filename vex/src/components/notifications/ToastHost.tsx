'use client';

import {useCallback, useEffect, useState} from 'react';
import {X} from 'lucide-react';

type ToastItem = {id: string; title: string};

const TOAST_MS = 3000;

export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);

  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
  }, []);

  useEffect(() => {
    const onToast = (e: Event) => {
      const ce = e as CustomEvent<{title?: string}>;
      const title = ce.detail?.title?.trim() || '新通知';
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      setItems((prev) => [...prev.slice(-4), {id, title}]);
      window.setTimeout(() => remove(id), TOAST_MS);
    };
    window.addEventListener('openworld:toast', onToast);
    return () => window.removeEventListener('openworld:toast', onToast);
  }, [remove]);

  if (items.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-[310] flex flex-col gap-2 sm:bottom-6 sm:right-6"
      aria-live="polite"
    >
      {items.map((it) => (
        <div
          key={it.id}
          className="pointer-events-auto flex max-w-[min(100vw-2rem,20rem)] items-start gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-sm shadow-lg"
        >
          <p className="min-w-0 flex-1 font-medium leading-snug text-foreground">{it.title}</p>
          <button
            type="button"
            onClick={() => remove(it.id)}
            className="shrink-0 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
