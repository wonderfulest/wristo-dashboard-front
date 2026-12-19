import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api'

export interface TrafficDay {
  date: string
  visitors: number
  clicks: number
  arrivals: number
}
export interface TrafficReport {
  timezone: string
  limited: boolean
  daily: TrafficDay[]
}

export const getGarminFaceTraffic = (days: number): Promise<ApiResponse<TrafficReport>> =>
  instance.get('/admin/ga/garminface', { params: { days } })
