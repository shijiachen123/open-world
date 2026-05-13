import {getSupabaseBrowserClient} from '@/lib/supabase/client';

import type {AgentTaskDraftPayload} from '@/components/quest-hub/agent-task-publish-constants';

export const AGENT_TASK_DRAFTS_TABLE = 'agent_task_drafts';

export type AgentTaskDraftRow = {
  id: string;
  user_id: string;
  payload: AgentTaskDraftPayload;
  created_at: string;
  updated_at: string;
};

function safePayload(raw: unknown): AgentTaskDraftPayload {
  if (!raw || typeof raw !== 'object') return {} as AgentTaskDraftPayload;
  return raw as AgentTaskDraftPayload;
}

export async function listAgentTaskDraftRows(): Promise<{rows: AgentTaskDraftRow[]; error: string | null}> {
  try {
    const supabase = getSupabaseBrowserClient();
    const {
      data: {user},
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) return {rows: [], error: 'not_signed_in'};

    const {data, error} = await supabase
      .from(AGENT_TASK_DRAFTS_TABLE)
      .select('id, user_id, payload, created_at, updated_at')
      .order('updated_at', {ascending: false});

    if (error) return {rows: [], error: error.message};
    const rows = (data ?? []).map((row) => ({
      ...row,
      payload: safePayload(row.payload),
    })) as AgentTaskDraftRow[];
    return {rows, error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {rows: [], error: msg};
  }
}

export async function getAgentTaskDraftRow(
  id: string,
): Promise<{row: AgentTaskDraftRow | null; error: string | null}> {
  try {
    const supabase = getSupabaseBrowserClient();
    const {
      data: {user},
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) return {row: null, error: 'not_signed_in'};

    const {data, error} = await supabase
      .from(AGENT_TASK_DRAFTS_TABLE)
      .select('id, user_id, payload, created_at, updated_at')
      .eq('id', id)
      .maybeSingle();

    if (error) return {row: null, error: error.message};
    if (!data) return {row: null, error: null};
    return {
      row: {...data, payload: safePayload(data.payload)} as AgentTaskDraftRow,
      error: null,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {row: null, error: msg};
  }
}

export async function upsertAgentTaskDraft(params: {
  draftId: string | null;
  payload: AgentTaskDraftPayload;
}): Promise<{id: string | null; error: string | null}> {
  try {
    const supabase = getSupabaseBrowserClient();
    const {
      data: {user},
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) return {id: null, error: 'not_signed_in'};

    const now = new Date().toISOString();

    if (params.draftId) {
      const {data, error} = await supabase
        .from(AGENT_TASK_DRAFTS_TABLE)
        .update({payload: params.payload, updated_at: now})
        .eq('id', params.draftId)
        .eq('user_id', user.id)
        .select('id')
        .maybeSingle();

      if (error) return {id: null, error: error.message};
      return {id: data?.id ?? params.draftId, error: null};
    }

    const {data, error} = await supabase
      .from(AGENT_TASK_DRAFTS_TABLE)
      .insert({user_id: user.id, payload: params.payload, updated_at: now})
      .select('id')
      .single();

    if (error) return {id: null, error: error.message};
    return {id: data?.id ?? null, error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {id: null, error: msg};
  }
}

export async function deleteAgentTaskDraftRow(id: string): Promise<{error: string | null}> {
  try {
    const supabase = getSupabaseBrowserClient();
    const {
      data: {user},
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) return {error: 'not_signed_in'};

    const {error} = await supabase.from(AGENT_TASK_DRAFTS_TABLE).delete().eq('id', id).eq('user_id', user.id);

    if (error) return {error: error.message};
    return {error: null};
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {error: msg};
  }
}
