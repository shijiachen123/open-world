'use client';

import {use} from 'react';
import {notFound} from 'next/navigation';
import AgentEdit from '@/views/AgentEdit';
import {useAdminShelfAgents} from '@/context/AdminShelfAgentContext';

export default function Page({params}: {params: Promise<{agentId: string}>}) {
  const {agentId} = use(params);
  const {getShelfAgent} = useAdminShelfAgents();
  const agent = getShelfAgent(agentId);
  if (!agent) notFound();
  return <AgentEdit initial={agent} />;
}
