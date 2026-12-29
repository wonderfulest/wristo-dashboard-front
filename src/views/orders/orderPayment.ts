import type { PurchaseRecordVO } from '@/types/api'

export const formatOrderAmount = (amount: number | null | undefined, currency?: string | null): string => {
  if (amount == null) return '—'
  return `${currency || 'USD'} ${(amount / 100).toFixed(2)}`
}

export const orderAmount = (row: PurchaseRecordVO, amount: number | null | undefined): string =>
  row.origin === 'app_store_test' ? '0.00' : formatOrderAmount(amount, row.currencyCode)

export const taxAmount = (row: PurchaseRecordVO): string => {
  if (row.origin === 'app_store_test') return '0.00'
  return row.tax == null ? '—' : row.tax > 0 ? orderAmount(row, row.tax) : 'N/A'
}

export const adSource = (row: PurchaseRecordVO): string => {
  if (row.paymentMethod !== 'apple') return '—'
  if (row.appleAdsAttributed == null) return '未知'
  if (!row.appleAdsAttributed) return 'Apple 未归因'
  return row.appleAdsCampaignId ? `Apple Ads · ${row.appleAdsCampaignId}` : 'Apple Ads'
}

export const paidAmount = (row: PurchaseRecordVO): string => {
  if (row.origin === 'app_store_test') return '0.00'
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
  row.origin !== 'app_store_test' && row.paymentMethod === 'apple' && !row.earnings ? '—' : orderAmount(row, row.earnings)
