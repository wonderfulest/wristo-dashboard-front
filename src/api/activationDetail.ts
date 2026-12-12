import request from '@/config/axios'
import type { ApiResponse } from '@/types/api'

export interface ActivationDeviceDetail {
  deviceKey: string | null
  deviceName: string | null
  activationCount: number
  appCount: number
  historicalCount: number
  firstActivatedAt: string | null
  lastActivatedAt: string | null
}
export interface ActivationTimelineItem {
  trialId: number
  appId: number | null
  appName: string | null
  appImageUrl: string | null
  appUrl: string | null
  deviceKey: string | null
  deviceName: string | null
  partNumber: string | null
  activationPlatform: string
  miniProgram: string | null
  source: string
  channel: string
  activationUserId?: number | null
  membershipLifetime?: boolean | null
  membershipExpiresAt?: string | null
  activatedAt: string | null
  countryCode: string | null
  countryName: string | null
  region: string | null
  city: string | null
  locationSource: string | null
  locationCapturedAt: string | null
  purchaseCountryCode: string | null
}
export interface ActivationBinding {
  id: number
  appId: number
  appName: string | null
  deviceName: string
  entitlementType: 'SINGLE' | 'BUNDLE' | 'SUBSCRIPTION'
  updatedMillis: number | null
}
export interface ActivationDetail {
  bindings: ActivationBinding[]
  canRelease: boolean
  apps: Array<{ appId: number; appName: string | null; activationCount: number; deviceCount: number; lastActivatedAt: string | null }>
  email: string
  timezone: string
  summary: {
    activationCount: number; appCount: number; deviceCount: number; historicalCount: number
    firstActivatedAt: string | null; lastActivatedAt: string | null
  }
  devices: ActivationDeviceDetail[]
  items: ActivationTimelineItem[]
  total: number
  page: number
  pageSize: number
  historical: boolean
}
export interface ActivationDetailQuery {
  activationPlatform?: string
  email: string
  startDate?: string
  endDate?: string
  historical: boolean
  page: number
  pageSize: number
}
export const getActivationDetail = (params: ActivationDetailQuery): Promise<ApiResponse<ActivationDetail>> =>
  request.get('/admin/analytics/activations/user', { params })

export const releaseActivation = (email: string, row: ActivationBinding): Promise<ApiResponse<boolean>> =>
  request.post(`/admin/analytics/activations/user/${row.id}/release`, {
    email, appId: row.appId, updatedMillis: row.updatedMillis
  })
