import instance from '@/config/axios'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { PayoutVO } from '@/types/payout'

// 分页获取收入结算记录（支持排序：total_income_to_date/current_balance; order: asc/desc）
export interface PayoutPageQueryDTO {
  pageNum: number
  pageSize: number
  orderBy?: string
  userId?: number
  payoutStatus?: 'settled' | 'paid'
}

export const pagePayouts = (
  dto: PayoutPageQueryDTO
): Promise<ApiResponse<PageResponse<PayoutVO>>> => {
  return instance.post('/admin/payout/page?populate=user', dto)
}

// 仅登记外部打款结果，服务端在事务内核对结算期、金额和币种。
export const handlePayoutPaid = (
  userId: number,
  confirmation: { paddlePayoutId: string, nextPayoutAmount: number, currencyCode: string }
): Promise<ApiResponse<boolean>> => {
  return instance.post(`/admin/payout/handle-payout-paid/${userId}`, confirmation)
}
