'use client';

import {useRouter} from 'next/navigation';
import {useEffect} from 'react';

import {useSupabaseSessionUser} from '@/hooks/useSupabaseSessionUser';
import {useOpenWorld} from '@/context/OpenWorldContext';
import UserProfilePage from '@/views/UserProfilePage';

export default function Page() {
  const router = useRouter();
  const {user, loading} = useSupabaseSessionUser();
  const {role} = useOpenWorld();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/?auth=required&next=/profile');
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">加载中…</div>
    );
  }

  return <UserProfilePage sessionUser={user} demoRole={role} />;
}
