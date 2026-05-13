import AgentUpsertForm from '@/components/marketplace/AgentUpsertForm';
import type {ShelfAgent} from '@/types/marketplace-display';

export default function AgentEdit({initial}: {initial: ShelfAgent}) {
  return <AgentUpsertForm mode="edit" initial={initial} />;
}
