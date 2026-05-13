import {sanitizeReferenceStorageFileName} from '@/lib/agent-task-references/storage-client';
import {getSupabaseBrowserClient} from '@/lib/supabase/client';

export const AGENT_TASK_COVERS_BUCKET = 'agent-task-covers';

const MAX_COVER_BYTES = 5 * 1024 * 1024;

const ALLOWED_COVER_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export async function uploadAgentTaskCoverImage(
  file: File,
): Promise<{publicUrl: string | null; error: string | null}> {
  try {
    if (file.size > MAX_COVER_BYTES) {
      return {publicUrl: null, error: `封面图不超过 ${MAX_COVER_BYTES / 1024 / 1024}MB`};
    }
    const mime = file.type || 'application/octet-stream';
    if (!ALLOWED_COVER_MIME.has(mime)) {
      return {publicUrl: null, error: '仅支持 JPEG、PNG、WebP、GIF'};
    }

    const supabase = getSupabaseBrowserClient();
    const {
      data: {user},
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) return {publicUrl: null, error: 'not_signed_in'};

    const safe = sanitizeReferenceStorageFileName(file.name);
    const ext =
      mime === 'image/png'
        ? 'png'
        : mime === 'image/webp'
          ? 'webp'
          : mime === 'image/gif'
            ? 'gif'
            : 'jpg';
    const leaf = safe.includes('.') ? safe : `${safe}.${ext}`;
    const objectPath = `${user.id}/${crypto.randomUUID()}_${leaf}`;

    const {error} = await supabase.storage.from(AGENT_TASK_COVERS_BUCKET).upload(objectPath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: mime,
    });

    if (error) return {publicUrl: null, error: error.message};

    const {data} = supabase.storage.from(AGENT_TASK_COVERS_BUCKET).getPublicUrl(objectPath);
    const publicUrl = data?.publicUrl ?? null;
    return {publicUrl, error: publicUrl ? null : '无法生成封面访问地址'};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {publicUrl: null, error: msg};
  }
}
