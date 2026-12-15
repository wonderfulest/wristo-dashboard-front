import type { PurchaseRecordVO } from '@/types/api'

export const formatOrderAmount = (amount: number | null | undefined, currency?: string | null): string => {
  if (amount == null) return '—'
  return `${currency || 'USD'} ${(amount / 100).toFixed(2)}`
}

export const adSource = (row: PurchaseRecordVO): string => {
  if (row.paymentMethod !== 'apple') return '—'
  if (row.appleAdsAttributed == null) return '未知'
  if (!row.appleAdsAttributed) return 'Apple 未归因'
  return row.appleAdsCampaignId ? `Apple Ads · ${row.appleAdsCampaignId}` : 'Apple Ads'
}

export const paidAmount = (row: PurchaseRecordVO): string => {
  if (row.paymentMethod !== 'apple') return formatOrderAmount(row.grandTotal, row.currencyCode)
  if (!row.currencyCode) return '—'
  if (row.paidAmount == null) {
    return row.grandTotal ? formatOrderAmount(row.grandTotal, row.currencyCode) : '—'
  }
  return `${row.currencyCode} ${Number(row.paidAmount).toLocaleString('en-US', {
    minimumFractionDigits: 2, maximumFractionDigits: 3,
  })}`
}

// Apple reports the customer price separately from developer proceeds.
export const shareAmount = (row: PurchaseRecordVO): string =>
  row.paymentMethod === 'apple' && !row.earnings ? '—' : formatOrderAmount(row.earnings, row.currencyCode)
