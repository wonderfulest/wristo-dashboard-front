import type { PurchaseRecordPageQueryDTO } from '../../types/purchase'

export const presets = [
  ['正式购买', 'production', 'regular', ''],
  ['会员订阅', 'production', 'subscription', ''],
  ['测试订单', 'test', 'all', ''],
  ['退款订单', 'production', 'all', '3'],
  ['全部订单', 'all', 'all', ''],
] as const

export function readFilters(query: Record<string, unknown> = {}) {
  const get = (key: string) => typeof query[key] === 'string' ? query[key].trim() : ''
  const origin = get('origin')
  const test = origin === 'app_store_test'
  const start = get('startDate')
  const end = get('endDate')
  return {
    appId: Number(get('appId')) || null, email: get('email'), orderNo: get('orderNo'),
    dates: start && end ? [start, end] : [],
    environment: get('environment') || (test ? 'test' : 'production'),
    orderType: get('orderType') || (test || origin === 'wechat-membership-sync' ? 'all' : 'regular'),
    paymentMethod: get('paymentMethod'), status: get('status'), origin,
    countryCode: get('countryCode'), adSource: get('adSource'),
    minAmount: get('minAmount'), maxAmount: get('maxAmount'), zeroAmount: get('zeroAmount'),
  }
}

export function historyQuery(f: ReturnType<typeof readFilters>, pageNum: number): PurchaseRecordPageQueryDTO {
  return {
    pageNum, pageSize: 10, appId: f.appId, email: f.email.trim() || undefined,
    orderNo: f.orderNo.trim() || undefined, origin: f.origin?.trim() || undefined,
    startDate: f.dates?.[0], endDate: f.dates?.[1],
    environment: f.environment, orderType: f.orderType,
    paymentMethod: f.paymentMethod || undefined, status: Number(f.status) || undefined,
    countryCode: f.countryCode.trim().toUpperCase() || undefined, adSource: f.adSource || undefined,
    minAmount: f.minAmount === '' ? undefined : Number(f.minAmount),
    maxAmount: f.maxAmount === '' ? undefined : Number(f.maxAmount),
    zeroAmount: !f.zeroAmount ? undefined : f.zeroAmount === 'true',
  }
}
