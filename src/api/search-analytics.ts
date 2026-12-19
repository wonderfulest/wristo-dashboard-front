import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api'

export interface SearchStats {
  keyword: string | null
  searches: number
  zeros: number
  noDirect: number
  clicks: number
  buyers: number
}
export interface SearchReport {
  total: SearchStats
  popular: SearchStats[]
  empty: SearchStats[]
  expanded: SearchStats[]
}
export function searchReport(days: number, source: string): Promise<ApiResponse<SearchReport>> {
  return instance.get('/admin/catalog-cn/search-analytics', { params: { days, source } })
}
