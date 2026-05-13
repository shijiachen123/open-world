import type {Metadata} from 'next';

import DevCenterHub from '@/views/DevCenterHub';

export const metadata: Metadata = {
  title: '开发者中心 · OpenWorld',
  description: '公开人才与个人作品集展示。',
};

export default function Page() {
  return <DevCenterHub />;
}
