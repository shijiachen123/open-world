'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {SHELF_AGENTS} from '@/data/seedMarketplace';
import type {ShelfAgent} from '@/types/marketplace-display';

const STORAGE_KEY = 'openworld_console_shelf_agents_v1';

function cloneBaseline(): ShelfAgent[] {
  return JSON.parse(JSON.stringify(SHELF_AGENTS)) as ShelfAgent[];
}

export type AdminShelfAgentApi = {
  agents: ShelfAgent[];
  listApprovedShelfAgents: () => ShelfAgent[];
  getShelfAgent: (id: string) => ShelfAgent | undefined;
  listAgentsByDeveloper: (developerId: string) => ShelfAgent[];
  listSimilarAgents: (agent: ShelfAgent, limit?: number) => ShelfAgent[];
  approveAgent: (id: string) => void;
  rejectAgent: (id: string) => void;
};

const AdminShelfAgentContext = createContext<AdminShelfAgentApi | null>(null);

export function AdminShelfAgentProvider({children}: {children: ReactNode}) {
  const [agents, setAgents] = useState<ShelfAgent[]>(() => cloneBaseline());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ShelfAgent[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setAgents(parsed);
        }
      }
    } catch {
      /* ignore corrupt storage */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(agents));
  }, [agents, hydrated]);

  const approveAgent = useCallback((id: string) => {
    const now = new Date().toISOString();
    setAgents((prev) =>
      prev.map((a) =>
        a.id === id ? {...a, status: 'approved', approved_at: now, updated_at: now} : a,
      ),
    );
  }, []);

  const rejectAgent = useCallback((id: string) => {
    const now = new Date().toISOString();
    setAgents((prev) =>
      prev.map((a) => (a.id === id ? {...a, status: 'rejected', updated_at: now} : a)),
    );
  }, []);

  const listApprovedShelfAgents = useCallback(
    () => agents.filter((a) => a.status === 'approved'),
    [agents],
  );

  const getShelfAgent = useCallback(
    (id: string) => agents.find((a) => a.id === id || a.slug === id),
    [agents],
  );

  const listAgentsByDeveloper = useCallback(
    (developerId: string) => agents.filter((a) => a.developer_id === developerId),
    [agents],
  );

  const listSimilarAgents = useCallback(
    (agent: ShelfAgent, limit = 6) =>
      agents
        .filter((a) => a.status === 'approved')
        .filter((a) => a.id !== agent.id && a.category === agent.category)
        .slice(0, limit),
    [agents],
  );

  const value = useMemo(
    (): AdminShelfAgentApi => ({
      agents,
      listApprovedShelfAgents,
      getShelfAgent,
      listAgentsByDeveloper,
      listSimilarAgents,
      approveAgent,
      rejectAgent,
    }),
    [
      agents,
      listApprovedShelfAgents,
      getShelfAgent,
      listAgentsByDeveloper,
      listSimilarAgents,
      approveAgent,
      rejectAgent,
    ],
  );

  return (
    <AdminShelfAgentContext.Provider value={value}>{children}</AdminShelfAgentContext.Provider>
  );
}

export function useAdminShelfAgents(): AdminShelfAgentApi {
  const ctx = useContext(AdminShelfAgentContext);
  if (!ctx) {
    throw new Error('useAdminShelfAgents must be used within AdminShelfAgentProvider');
  }
  return ctx;
}
