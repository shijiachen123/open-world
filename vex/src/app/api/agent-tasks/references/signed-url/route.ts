import {NextRequest, NextResponse} from 'next/server';

import {AGENT_TASK_REFERENCES_BUCKET} from '@/lib/agent-task-references/storage-client';
import {createSupabaseAdminClient} from '@/lib/supabase/admin';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isSafeObjectPath(p: string): boolean {
  if (p.length < 3 || p.length > 512) return false;
  if (p.includes('..') || p.startsWith('/') || p.includes('\\')) return false;
  return /^[a-zA-Z0-9._/-]+$/.test(p);
}

function referencePathsFromTaskRow(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const paths: string[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const path = (item as Record<string, unknown>).path;
    if (typeof path === 'string' && path) paths.push(path);
  }
  return paths;
}

/**
 * GET ?taskId=&path=&expiresIn=
 * 校验 path 为该任务的参考资料或该任务下某条投标的计划书路径后，用 service role 签发 Storage 签名 URL。
 */
export async function GET(req: NextRequest) {
  const taskId = req.nextUrl.searchParams.get('taskId')?.trim() ?? '';
  const path = req.nextUrl.searchParams.get('path')?.trim() ?? '';
  const expiresRaw = req.nextUrl.searchParams.get('expiresIn');
  const parsed = expiresRaw ? Number.parseInt(expiresRaw, 10) : NaN;
  const base = Number.isFinite(parsed) ? parsed : 7200;
  const expiresIn = Math.min(86_400, Math.max(60, base));

  if (!UUID_RE.test(taskId)) {
    return NextResponse.json({error: 'invalid_task_id'}, {status: 400});
  }
  if (!isSafeObjectPath(path)) {
    return NextResponse.json({error: 'invalid_path'}, {status: 400});
  }

  let admin: ReturnType<typeof createSupabaseAdminClient>;
  try {
    admin = createSupabaseAdminClient();
  } catch {
    return NextResponse.json({error: 'server_misconfigured'}, {status: 503});
  }

  const {data: task, error: taskErr} = await admin
    .from('agent_tasks')
    .select('id, reference_attachments, solution_attachments')
    .eq('id', taskId)
    .maybeSingle();

  if (taskErr || !task) {
    return NextResponse.json({error: 'task_not_found'}, {status: 404});
  }

  const refPaths = referencePathsFromTaskRow(task.reference_attachments);
  const solPaths = referencePathsFromTaskRow(task.solution_attachments);
  const inTaskRefs = refPaths.includes(path) || solPaths.includes(path);

  let inBidProposal = false;
  if (!inTaskRefs) {
    const {data: bid, error: bidErr} = await admin
      .from('agent_task_bids')
      .select('id')
      .eq('task_id', taskId)
      .eq('proposal_path', path)
      .maybeSingle();
    if (!bidErr && bid) inBidProposal = true;
  }

  if (!inTaskRefs && !inBidProposal) {
    return NextResponse.json({error: 'path_not_linked_to_task'}, {status: 403});
  }

  const {data, error} = await admin.storage
    .from(AGENT_TASK_REFERENCES_BUCKET)
    .createSignedUrl(path, expiresIn);

  if (error || !data?.signedUrl) {
    const msg = error?.message ?? 'sign_failed';
    const status = /not found|404|No such file/i.test(msg) ? 404 : 502;
    return NextResponse.json({error: msg}, {status});
  }

  return NextResponse.json({url: data.signedUrl, expiresIn});
}
