import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api'

export interface State {
  version: number
  policy: {
    enabled: boolean
    images: boolean
    perMinute: number
    perDay: number
    concurrency: number
    imageMiB: number
    message: string
  }
}
export interface Stats { success: number; failed: number; limited: number; millis: number }

const base = '/admin/public-wrt'
export const getWrt = (): Promise<ApiResponse<{ available: boolean; state: State }>> => instance.get(base)
export const saveWrt = (state: State): Promise<ApiResponse<State>> => instance.put(base, state)
export const getStats = (): Promise<ApiResponse<Stats>> => instance.get(base + '/stats')
