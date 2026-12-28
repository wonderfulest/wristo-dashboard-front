import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api'
import type { RevenueInsights } from '@/types/revenue-insights'

export async function getRevenueInsights(from: string, to: string, signal: AbortSignal): Promise<RevenueInsights> {
  const res: ApiResponse<RevenueInsights> = await instance.get('/admin/analytics/revenue', {
    params: { from, to },
    signal,
  })
  if (!res.data) throw new Error(res.msg || '未返回收入数据')
  return res.data
}
