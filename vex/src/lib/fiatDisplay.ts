/** 人民币法币展示（currency 使用 CNY） */
export function formatTaskBounty(amount: number, currency: string): string {
  const c = currency.toUpperCase();
  if (c === 'CNY' || c === 'RMB') {
    return `${amount.toLocaleString('zh-CN')} 元`;
  }
  return `${amount.toLocaleString('zh-CN')} ${currency}`;
}

/** 分 → 带符号金额 + 单位（流水等） */
export function formatCentsWithUnit(cents: number, currency: string): string {
  const v = cents / 100;
  const abs = Math.abs(v).toLocaleString('zh-CN', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const sign = cents < 0 ? '-' : cents > 0 ? '+' : '';
  const unit = currency.toUpperCase() === 'CNY' || currency.toUpperCase() === 'RMB' ? '元' : currency;
  return `${sign}${abs} ${unit}`;
}
