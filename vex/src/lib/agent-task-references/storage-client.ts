import {getSupabaseBrowserClient} from '@/lib/supabase/client';

export const AGENT_TASK_REFERENCES_BUCKET = 'agent-task-references';

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

/**
 * Storage 对象 key 仅允许受限 ASCII（Supabase/S3 对含中文等 Unicode 的路径会报 InvalidKey）。
 * 原始文件名仍保存在表单 / 草稿 payload 的 fileName 字段供展示。
 */
export function sanitizeReferenceStorageFileName(name: string): string {
  const ascii =
    name
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/_{2,}/g, '_')
      .replace(/^[\s._-]+|[\s._-]+$/g, '')
      .slice(0, 180) || 'file';
  return ascii;
}

export async function uploadAgentTaskReferenceFile(
  file: File,
): Promise<{path: string | null; error: string | null}> {
  try {
    if (file.size > MAX_UPLOAD_BYTES) {
      return {path: null, error: `单文件不超过 ${MAX_UPLOAD_BYTES / 1024 / 1024}MB`};
    }

    const supabase = getSupabaseBrowserClient();
    const {
      data: {user},
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) return {path: null, error: 'not_signed_in'};

    const safe = sanitizeReferenceStorageFileName(file.name);
    const objectPath = `${user.id}/${crypto.randomUUID()}_${safe}`;

    const {error} = await supabase.storage.from(AGENT_TASK_REFERENCES_BUCKET).upload(objectPath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || 'application/octet-stream',
    });

    if (error) return {path: null, error: error.message};
    return {path: objectPath, error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {path: null, error: msg};
  }
}

export async function deleteAgentTaskReferencePaths(paths: string[]): Promise<{error: string | null}> {
  if (!paths.length) return {error: null};
  try {
    const supabase = getSupabaseBrowserClient();
    const {
      data: {user},
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) return {error: 'not_signed_in'};

    const allowed = paths.filter((p) => p.startsWith(`${user.id}/`));
    if (!allowed.length) return {error: null};

    const {error} = await supabase.storage.from(AGENT_TASK_REFERENCES_BUCKET).remove(allowed);
    if (error) return {error: error.message};
    return {error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {error: msg};
  }
}

/** 私有桶预览 / 发布描述中的临时下载链接（秒） */
export async function getAgentTaskReferenceSignedUrl(
  path: string,
  expiresIn = 7200,
): Promise<{url: string | null; error: string | null}> {
  try {
    const supabase = getSupabaseBrowserClient();
    const {data, error} = await supabase.storage
      .from(AGENT_TASK_REFERENCES_BUCKET)
      .createSignedUrl(path, expiresIn);

    if (error) return {url: null, error: error.message};
    return {url: data?.signedUrl ?? null, error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {url: null, error: msg};
  }
}

/**
 * 任务详情 / 投标计划书：路径属发布者私有桶，浏览者非 owner 时客户端无法签名；
 * 经服务端校验 path 绑定到该 task（参考资料或投标 proposal）后签发 URL。
 */
export async function getAgentTaskReferenceSignedUrlForTask(
  taskId: string,
  path: string,
  expiresIn = 7200,
): Promise<{url: string | null; error: string | null}> {
  try {
    const params = new URLSearchParams({
      taskId,
      path,
      expiresIn: String(expiresIn),
    });
    const res = await fetch(`/api/agent-tasks/references/signed-url?${params.toString()}`, {
      method: 'GET',
      credentials: 'same-origin',
    });
    const json: unknown = await res.json().catch(() => null);
    const url =
      json &&
      typeof json === 'object' &&
      'url' in json &&
      typeof (json as {url: unknown}).url === 'string'
        ? (json as {url: string}).url
        : null;
    const errMsg =
      json &&
      typeof json === 'object' &&
      'error' in json &&
      typeof (json as {error: unknown}).error === 'string'
        ? (json as {error: string}).error
        : null;
    if (!res.ok) {
      return {url: null, error: errMsg ?? `请求失败 (${res.status})`};
    }
    if (!url) {
      return {url: null, error: errMsg ?? '无签名链接'};
    }
    return {url, error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {url: null, error: msg};
  }
}
