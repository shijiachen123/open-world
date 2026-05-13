import type {AgentPricingMode} from '@/types/marketplace-prd';

export function formatSubscriberCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}k+`;
  return String(n);
}

export function formatPricing(mode: AgentPricingMode, price: number | null): string {
  if (mode === 'free') return '免费';
  if (price == null) return '定价待定';
  switch (mode) {
    case 'monthly':
      return `¥${price}/月`;
    case 'yearly':
      return `¥${price}/年`;
    case 'buyout':
      return `¥${price} 买断`;
    case 'usage':
      return `¥${price}/次`;
    default:
      return '—';
  }
}

export function ratingStars(avg: number | null): string {
  if (avg == null) return '暂无评分';
  return `${avg.toFixed(1)} / 5`;
}
