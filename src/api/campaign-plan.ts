import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api'
export interface CampaignPlanInput {
  name: string
  segmentId: number
  emailTemplateId: number
  variables: string
  productIds: number[]
  frequency: 'WEEKLY' | 'MONTHLY'
  dayOfPeriod: number
  sendTime: string
  timeZone: string
  enabled: boolean
}
export interface CampaignPlan extends CampaignPlanInput { id: number; nextRunAt: number | null; lastError?: string }
export interface CampaignPlanRun { id: number; planId: number; campaignId: number; scheduledAt: number; status: 'READY' | 'COMPLETED' | 'CANCELLED'; recipientCount: number; templateId: number; createdAt: number }
const base = '/admin/campaign-plans'
export const listCampaignPlans = (segmentId?: number): Promise<ApiResponse<CampaignPlan[]>> => instance.get(base, { params: { segmentId } })
export const createCampaignPlan = (body: CampaignPlanInput): Promise<ApiResponse<CampaignPlan>> => instance.post(base, body)
export const updateCampaignPlan = (id: number, body: CampaignPlanInput): Promise<ApiResponse<CampaignPlan>> => instance.post(`${base}/${id}/update`, body)
export const setCampaignPlanEnabled = (id: number, enabled: boolean): Promise<ApiResponse<CampaignPlan>> => instance.post(`${base}/${id}/enabled`, { enabled })
export const listCampaignPlanRuns = (id: number): Promise<ApiResponse<CampaignPlanRun[]>> => instance.get(`${base}/${id}/runs`)
export const previewCampaignPlan = (id: number): Promise<ApiResponse<string>> => instance.get(`${base}/${id}/preview`)
