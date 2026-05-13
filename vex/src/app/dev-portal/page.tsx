import {Suspense} from 'react';
import DevPortal from '@/views/DevPortal';

export default function Page() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-white/50">加载开发者中心…</div>}>
      <DevPortal />
    </Suspense>
  );
}
