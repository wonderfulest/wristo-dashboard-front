import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api'
import type { CampaignPlanRun } from './campaign-plan'
export interface WorkflowPayload {
  name: string
  description: string
  templateId: number | null
  subject: string
  contentHtml: string
  variables: string
  productIds: number[]
  segmentId: number | null
  mode: 'IMMEDIATE' | 'ONCE' | 'WEEKLY' | 'MONTHLY'
  scheduledAt: string | null
  dayOfPeriod: number
  sendTime: string
  timeZone: string
}
export interface Workflow {
  id: number
  revision: number
  status: 'DRAFT' | 'ACTIVE' | 'PAUSED'
  payload: WorkflowPayload
  planId?: number
  updatedAt: number
  nextRunAt?: number | null
  lastError?: string | null
}
export interface MailPreview {
  subject: string
  fromEmail: string
  html: string
}
export interface WorkflowPreflight {
  confirmationToken: string
  mail: MailPreview
  audience: {
    total: number
    exclusions?: Record<string,number>
    invalid: number
    duplicates: number
    valid: number
    calculatedAt: number
  }
  nextRunAt: number
}
const base = '/admin/marketing-workflows'
export const listWorkflows = (): Promise<ApiResponse<Workflow[]>> =>
  instance.get(base)
export const getWorkflow = (id: number): Promise<ApiResponse<Workflow>> =>
  instance.get(`${base}/${id}`)
export const saveWorkflow = (body: {
  id?: number
  revision?: number
  payload: WorkflowPayload
}): Promise<ApiResponse<Workflow>> => instance.post(`${base}/draft`, body)
export const previewWorkflow = (
  payload: WorkflowPayload,
): Promise<ApiResponse<MailPreview>> =>
  instance.post(`${base}/preview`, payload)
export const preflightWorkflow = (
  payload: WorkflowPayload,
): Promise<ApiResponse<WorkflowPreflight>> =>
  instance.post(`${base}/preflight`, payload)
export const activateWorkflow = (
  id: number,
  revision: number,
  confirmationToken: string,
): Promise<ApiResponse<Workflow>> =>
  instance.post(`${base}/${id}/activate`, { revision, confirmationToken })
export const pauseWorkflow = (id: number): Promise<ApiResponse<Workflow>> =>
  instance.post(`${base}/${id}/pause`)
export const workflowRuns = (
  id: number,
): Promise<ApiResponse<CampaignPlanRun[]>> => instance.get(`${base}/${id}/runs`)
export const testWorkflow = (
  payload: WorkflowPayload,
  toEmail?: string,
): Promise<ApiResponse<string>> =>
  instance.post(`${base}/test-send`, { payload, toEmail })
export function unwrap<T>(r: ApiResponse<T>): T {
  if (r.code !== 0 || r.data == null) throw new Error(r.msg || '请求失败')
  return r.data
}
export const failure = (e: unknown): string => {
  const value = e as {
    msg?: string
    response?: { data?: { msg?: string } }
    message?: string
  } | null
  return (
    value?.response?.data?.msg ||
    value?.msg ||
    value?.message ||
    '请求失败，请重试'
  )
}
export const newWorkflowPayload = (): WorkflowPayload => ({
  name: '',
  description: '',
  templateId: null,
  subject: '',
  contentHtml: '',
  variables: '{}',
  productIds: [],
  segmentId: null,
  mode: 'IMMEDIATE',
  scheduledAt: null,
  dayOfPeriod: 1,
  sendTime: '09:00',
  timeZone: 'Asia/Shanghai',
})

export const workflowAudience = (
  segmentId: number,
): Promise<ApiResponse<WorkflowPreflight['audience']>> =>
  instance.get(`${base}/audience`, { params: { segmentId } })

export const previewSavedWorkflow = (
  id: number,
): Promise<ApiResponse<MailPreview>> => instance.get(`${base}/${id}/preview`)

export function hydrateWorkflowPayload(
  payload: Partial<WorkflowPayload>,
): WorkflowPayload {
  const defaults = newWorkflowPayload()
  return Object.fromEntries(
    Object.entries(defaults).map(([key, fallback]) => [
      key,
      payload[key as keyof WorkflowPayload] ?? fallback,
    ]),
  ) as unknown as WorkflowPayload
}

export interface InvitationRoster {
  fingerprint: string
  count: number
  approved: boolean
  audience: WorkflowPreflight['audience']
}
export const invitationRoster = (id: number, revision: number): Promise<ApiResponse<InvitationRoster>> =>
  instance.get(`${base}/${id}/invitation`, { params: { revision } })
export const approveInvitation = (id: number, revision: number, confirmationToken: string): Promise<ApiResponse<InvitationRoster>> =>
  instance.post(`${base}/${id}/invitation/approve`, { revision, confirmationToken })
export const invitationPreflight = (id: number, revision: number): Promise<ApiResponse<WorkflowPreflight>> =>
  instance.post(`${base}/${id}/invitation/preflight`, null, { params: { revision } })
