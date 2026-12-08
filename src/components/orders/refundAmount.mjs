/** Paddle amounts are minor units; JPY/KRW do not have two decimal places. */
export function formatRefundAmount(amount, currency) {
  if (!currency || amount == null || !/^\d+$/.test(String(amount))) return '—'
  const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'code' })
  const digits = formatter.resolvedOptions().maximumFractionDigits
  return formatter.format(Number(amount) / 10 ** digits)
}
