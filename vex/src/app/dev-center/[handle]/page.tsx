import type {Metadata} from 'next';
import {notFound} from 'next/navigation';

import {DEVELOPER_HANDLES, getDeveloperByHandle} from '@/data/seedDevelopers';
import DeveloperProfilePage from '@/views/DeveloperProfilePage';

type Props = {params: Promise<{handle: string}>};

export function generateStaticParams() {
  return DEVELOPER_HANDLES.map((handle) => ({handle}));
}

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {handle} = await params;
  const dev = getDeveloperByHandle(handle);
  if (!dev) {
    return {title: '未找到'};
  }
  return {
    title: `${dev.display_name} (@${dev.handle}) · OpenWorld`,
    description: dev.headline,
  };
}

export default async function Page({params}: Props) {
  const {handle} = await params;
  const dev = getDeveloperByHandle(handle);
  if (!dev) {
    notFound();
  }
  return <DeveloperProfilePage developer={dev} />;
}
