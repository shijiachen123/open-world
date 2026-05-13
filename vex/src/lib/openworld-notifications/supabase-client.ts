import {getSupabaseBrowserClient} from '@/lib/supabase/client';
import type {AppMessage} from '@/types/openworld';

export const OPENWORLD_USER_NOTIFICATIONS_TABLE = 'openworld_user_notifications';

export type OpenworldUserNotificationRow = {
  id: string;
  user_id: string;
  kind: string;
  task_id: string;
  progress_event_id: string | null;
  title: string;
  body_preview: string;
  read_at: string | null;
  created_at: string;
};

const SERVER_MSG_ID_PREFIX = 'ow-n-';

export function serverNotificationToAppMessage(row: OpenworldUserNotificationRow): AppMessage {
  return {
    id: `${SERVER_MSG_ID_PREFIX}${row.id}`,
    title: row.title,
    body: row.body_preview,
    createdAt: row.created_at,
    read: Boolean(row.read_at),
    category: 'task',
    taskId: row.task_id,
  };
}

export function parseServerNotificationAppMessageId(id: string): string | null {
  if (!id.startsWith(SERVER_MSG_ID_PREFIX)) return null;
  const raw = id.slice(SERVER_MSG_ID_PREFIX.length);
  return raw.length > 0 ? raw : null;
}

export async function fetchMyOpenworldNotifications(): Promise<{
  rows: OpenworldUserNotificationRow[];
  error: string | null;
}> {
  try {
    const supabase = getSupabaseBrowserClient();
    const {
      data: {user},
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) return {rows: [], error: 'not_signed_in'};
    const {data, error} = await supabase
      .from(OPENWORLD_USER_NOTIFICATIONS_TABLE)
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', {ascending: false})
      .limit(80);
    if (error) return {rows: [], error: error.message};
    return {rows: (data ?? []) as OpenworldUserNotificationRow[], error: null};
  } catch (e) {
    return {rows: [], error: e instanceof Error ? e.message : String(e)};
  }
}

export async function markOpenworldNotificationRead(
  notificationId: string,
): Promise<{ok: boolean; error: string | null}> {
  try {
    const supabase = getSupabaseBrowserClient();
    const {
      data: {user},
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) return {ok: false, error: 'not_signed_in'};
    const {error} = await supabase
      .from(OPENWORLD_USER_NOTIFICATIONS_TABLE)
      .update({read_at: new Date().toISOString()})
      .eq('id', notificationId)
      .eq('user_id', user.id);
    if (error) return {ok: false, error: error.message};
    return {ok: true, error: null};
  } catch (e) {
    return {ok: false, error: e instanceof Error ? e.message : String(e)};
  }
}
