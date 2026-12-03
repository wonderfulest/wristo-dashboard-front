import instance from '@/config/axios'
import type { ApiResponse, PageResponse } from '@/types/api'

export interface UserProfileVO {
  id: number
  userId?: number
  country?: string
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

export const getUserProfile = (id: number): Promise<ApiResponse<UserProfileVO>> => {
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
