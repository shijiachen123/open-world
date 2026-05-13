import type {ContestStatus} from '@/types/marketplace-prd';

export const CONTEST_STATUS_LABEL: Record<ContestStatus, string> = {
  draft: '草稿',
  reviewing: '审核中',
  open: '报名中',
  developing: '开发中',
  judging: '评选中',
  finished: '已结束',
};

export function contestStatusBadgeClass(status: ContestStatus): string {
  switch (status) {
    case 'finished':
      return 'bg-muted text-muted-foreground';
    case 'judging':
      return 'bg-violet-500/20 text-violet-200';
    case 'developing':
      return 'bg-blue-500/20 text-blue-200';
    case 'open':
      return 'bg-emerald-500/20 text-emerald-200';
    default:
      return 'bg-secondary text-secondary-foreground';
  }
}
