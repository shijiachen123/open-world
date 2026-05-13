'use client';

import {useRouter} from 'next/navigation';
import {useEffect} from 'react';

import {useSupabaseSessionUser} from '@/hooks/useSupabaseSessionUser';
import AccountSettingsPage from '@/views/AccountSettingsPage';

export default function Page() {
  const router = useRouter();
  const {user, loading} = useSupabaseSessionUser();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/?auth=required&next=/account/settings');
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">加载中…</div>
    );
  }

  return <AccountSettingsPage sessionUser={user} />;
}
