import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api'

export const contactSources = ['Instagram', 'X', 'Facebook', 'YouTube', 'Other']
export const genders = { unknown: '未知', male: '男', female: '女', other: '其他' }
export const followerRanges = { unknown: '未知', lt1k: '不足 1 千', '1k_5k': '1 千–不足 5 千', '5k_10k': '5 千–不足 1 万', '10k_50k': '1 万–不足 5 万', '50k_100k': '5 万–不足 10 万', '100k_500k': '10 万–不足 50 万', '500k_1m': '50 万–不足 100 万', gte1m: '100 万及以上' }
export const collaborationStatuses = { not_contacted: '未联系', contacted: '已联系', negotiating: '洽谈中', agreed: '已达成', executing: '执行中', completed: '已完成', paused: '暂缓', declined: '未达成', do_not_contact: '不再联系' }
export type Gender = keyof typeof genders
export type FollowerRange = keyof typeof followerRanges
export type CollaborationStatus = keyof typeof collaborationStatuses
export interface ContactInput {
  genderConfirmation?: 'unconfirmed' | 'confirmed'; genderConfirmationEvidence?: string; genderConfirmationActor?: string; genderConfirmationAt?: string
  genderDecision?: 'unconfirmed' | 'confirmed'; genderDecisionEvidence?: string
  instagramCreatorConfirmation?: 'unconfirmed' | 'confirmed' | 'rejected'; instagramCreatorConfirmationEvidence?: string; instagramCreatorConfirmationActor?: string; instagramCreatorConfirmationAt?: string
  creatorDecision?: 'unconfirmed' | 'confirmed' | 'rejected'; creatorDecisionEvidence?: string
  marketingPermission?: 'unknown' | 'granted' | 'denied'; marketingPermissionEvidence?: string; marketingPermissionActor?: string; marketingPermissionAt?: string
  permissionDecision?: 'unknown' | 'granted' | 'denied'; permissionDecisionEvidence?: string
  id?: string; version?: number; email: string; displayName: string; gender: Gender
  emailStatus: 'pending' | 'verified' | 'invalid'; instagram: string; followerCount?: number
  followerRange: FollowerRange; followersApproximate?: boolean; observedAt?: string
  postCount?: number; followingCount?: number; source: string; sourceMethod: string
  sourceKeyword: string; sourceUrl: string; profession: string; notes: string
  garminStatus: 'pending' | 'confirmed'; watchModel: string; owner: string
  nextFollowUpAt?: string; allowSharedEmail?: boolean
}
export interface ProfileRow {
  key: string; contactId?: string; userId?: string; profileId?: string; displayName: string
  email: string; gender: Gender; instagram: string; followerCount?: number; followerRange: FollowerRange
  source: string; owner: string; status: CollaborationStatus; nextFollowUpAt?: string; completedCount: number
  purchaseCount?: number; trialCount?: number; hasBundle?: number; country?: string; watchModel?: string
  lastPurchaseTime?: string; lastLoginTime?: string; updatedAt?: string
}
export interface Collaboration {
  id?: string; title: string; status: CollaborationStatus; deliverables: string; deliveryUrl: string; version?: number; createdAt?: string
}
export interface ContactDetail {
  contact: ContactInput & { id: string; version: number; userId?: string; status: CollaborationStatus; completedCount: number }
  sources: { source: string; sourceMethod: string; sourceKeyword: string; sourceUrl: string; createdAt: string; actor: string }[]
  collaborations: Collaboration[]
  activities: { content: string; channel: string; createdAt: string; actor: string; type: string }[]
  segments: { id: string; name: string }[]
  mailHistory: { id: string; campaignId: string; campaignName: string; status: string; delivered: number; finishedAt?: string }[]
  accountCandidates: { id: string; email: string; nickname: string }[]
  profileId?: string
}
export interface ImportRow { line: number; data: ContactInput | null; action: 'create' | 'update' | 'conflict' | 'error' | 'duplicate'; message: string; contactId?: string; version?: number }
export interface ImportPreview { batchId: string; rows: ImportRow[] }
export interface ImportResult { rows: { line: number; status: 'success' | 'error' | 'skipped'; message: string; contactId?: string }[] }
export interface ContactQuery { scope: string; orderBy?: string; pageNum: number; pageSize: number; keyword: string; gender: string; source: string; followerRange: string; owner: string; status: string; dueOnly: boolean }
const base = '/admin/marketing-contacts'
const utcDate = (value?: string | null) => value ? new Date(value).toISOString() : value
async function data<T>(promise: Promise<ApiResponse<T>>): Promise<T> {
  const response = await promise
  if (response.code !== 0 || response.data == null) throw new Error(response.msg || '请求失败')
  return response.data
}
export const contactApi = {
  page: (params: ContactQuery) => data<{ list: ProfileRow[]; total: number }>(instance.get(`${base}/page`, { params })),
  detail: (id: string) => data<ContactDetail>(instance.get(`${base}/${id}`)),
  save: (input: Omit<ContactInput, 'owner' | 'sourceKeyword' | 'sourceUrl'>) => data<{ id: string }>(instance.post(`${base}/save`, { ...input, observedAt: utcDate(input.observedAt), nextFollowUpAt: utcDate(input.nextFollowUpAt) })),
  link: (id: string, userId: string | null, version: number) => instance.post(`${base}/${id}/link`, { userId, version }),
  activity: (id: string, input: { content: string; channel: string; nextFollowUpAt?: string | null; version: number }) => instance.post(`${base}/${id}/activities`, { ...input, nextFollowUpAt: utcDate(input.nextFollowUpAt) }),
  collaboration: (id: string, input: Collaboration & { contactVersion: number }) => instance.post(`${base}/${id}/collaborations`, input),
  preview: (text: string, defaults: { source: string; sourceMethod: string; sourceKeyword: string; owner: string }) => data<ImportPreview>(instance.post(`${base}/imports/preview`, { text, defaults })),
  confirm: (id: string, input: { lines: number[]; allowSharedEmail: boolean; overwrite: boolean }) => data<ImportResult>(instance.post(`${base}/imports/${id}/confirm`, input))
}
export const newContact = (): ContactInput => ({ email: '', displayName: '', gender: 'unknown', emailStatus: 'pending', instagram: '', followerRange: 'unknown', source: 'Instagram', sourceMethod: '人工搜索', sourceKeyword: '', sourceUrl: '', profession: '', notes: '', garminStatus: 'pending', watchModel: '', owner: '' })
export const localDateInput = (value?: string | null): string | undefined => {
  if (!value) return undefined
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return undefined
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}
export const contactError = (error: unknown) => error instanceof Error ? error.message : (error as { msg?: string })?.msg || '操作失败，请稍后重试'
