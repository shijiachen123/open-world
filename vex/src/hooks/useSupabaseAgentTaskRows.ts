'use client';

import {fetchAgentTasksRows, type AgentTaskRow} from '@/lib/agent-tasks/supabase-tasks';
import {useCallback, useEffect, useState} from 'react';

export function useSupabaseAgentTaskRows() {
  const [rows, setRows] = useState<AgentTaskRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const res = await fetchAgentTasksRows();
    setRows(res.rows);
    setError(res.error);
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {rows, loading, error, refresh};
}
