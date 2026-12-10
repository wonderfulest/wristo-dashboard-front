import instance from '@/config/axios'
import type { ApiResponse, PageResponse } from '@/types/api'

export interface UserProfileVO {
  id: number
  userId?: number
  nickname?: string
  username?: string
  avatar?: string
  email?: string
  emailVerified?: boolean
  registeredAt?: string
  registrationSource?: string
  lastLoginTime?: string
  country?: string
  watchModelName?: string
  watchModel?: string
  purchaseCount?: number
  trialCount?: number
  purchaseCategories?: string
  lastPurchaseTime?: string
  hasBundle?: number
  gender?: string
  age?: number
  birthday?: string
  createdAt?: string
  updatedAt?: string
}

// Behavior metrics are maintained by synchronization, not by the profile editor.
export interface UserProfileUpdateDTO {
  country?: string
  watchModel?: string
  gender?: string
  age?: number
  birthday?: string
}

export interface UserProfileCreateDTO extends UserProfileUpdateDTO {
  userId: number
}

export interface UserProfilePageQueryDTO {
  pageNum?: number
  pageSize?: number
  orderBy?: string
  userId?: number
  country?: string
  watchModel?: string
  hasPurchased?: boolean
  hasBundle?: number
}

export const createUserProfile = (data: UserProfileCreateDTO): Promise<ApiResponse<UserProfileVO>> => {
  return instance.post('/admin/user-profile/create', data)
}

export const updateUserProfile = (id: number, data: UserProfileUpdateDTO): Promise<ApiResponse<UserProfileVO>> => {
  return instance.post(`/admin/user-profile/update/${id}`, data)
}

export const getUserProfile = (id: number | string): Promise<ApiResponse<UserProfileVO>> => {
  return instance.get(`/admin/user-profile/${id}`)
}

export const getUserProfileByUser = (userId: number): Promise<ApiResponse<UserProfileVO>> => {
  return instance.get(`/admin/user-profile/by-user/${userId}`)
}

export const deleteUserProfile = (id: number): Promise<ApiResponse<void>> => {
  return instance.post(`/admin/user-profile/delete/${id}`)
}

export const pageUserProfiles = (dto: UserProfilePageQueryDTO): Promise<ApiResponse<PageResponse<UserProfileVO>>> => {
  return instance.post('/admin/user-profile/page', dto)
}

export interface UserProfileRefreshResult {
  processed: number
  completedAt: string
}

export const refreshAllUserProfiles = (): Promise<ApiResponse<UserProfileRefreshResult>> =>
  instance.post('/admin/user-profile/refresh-all', undefined, { timeout: 150000 })

export interface ContentPreferenceItem {
  id: number
  name: string
  count: number
}
export interface ContentPreferenceGroups {
  categories: ContentPreferenceItem[]
  styles: ContentPreferenceItem[]
  authors: ContentPreferenceItem[]
}
export interface UserContentPreferences {
  emailAvailable: boolean
  purchaseCount: number
  activationCount: number
  purchases: ContentPreferenceGroups
  activations: ContentPreferenceGroups
  generatedAt: string
}
export const getUserContentPreferences = (id: number): Promise<ApiResponse<UserContentPreferences>> =>
  instance.get(`/admin/user-profile/${id}/preferences`)
