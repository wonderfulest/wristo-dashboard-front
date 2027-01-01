import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api'

export interface PricePoint {
  usdCents: number
  amountFen: number
  productId: string
  enabled: boolean
  webEnabled: boolean
}
export interface PriceRow { point: PricePoint; published: boolean }
const url = '/admin/single-face-purchase-config/price-points'

export async function listPoints() {
  const result: ApiResponse<PriceRow[]> = await instance.get(url)
  if (result.code !== 0 || !Array.isArray(result.data)) throw new Error('无法读取价格点')
  return result.data
}

export async function savePoint(point: PricePoint, previous?: PricePoint) {
  const result: ApiResponse<PriceRow> = previous
    ? await instance.put(url + '/' + previous.usdCents, { point, previous })
    : await instance.post(url, { point })
  if (result.code !== 0 || !result.data?.point) throw new Error('请刷新核对保存结果')
  return result.data
}
