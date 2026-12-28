import instance from '@/config/axios'
import type { ApiResponse, UserInfo, PageResponse } from '@/types/api'
import type { UserUpdateDTO, UserStats } from '@/types/user'
import type { AdminEmailAccountCreateDTO } from '@/types/user'
import type { ChangeUserEmailDTO } from '@/types/user'
import type { PageQueryDTO } from '@/types/api'
import type { MchUserVO, UserMchUpdateDTO } from '@/types/user'
import type { OverviewFilters } from '@/components/users/userOverview.mjs'

export const getUserInfo = (): Promise<ApiResponse<UserInfo>> => {
  return instance.get('/users/info?populate=roles,premium')
}

export const updateUserInfo = (data: Partial<UserInfo>): Promise<ApiResponse<UserInfo>> => {
  return instance.post('/users/update/my-info', data)
}

export const uploadAvatar = (file: File): Promise<ApiResponse<string>> => {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('folder', 'merchant/avatar')
  formData.append('suffix', file.name.split('.').pop() || 'png')
  return instance.post('/files/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
}

export const getUserList = (): Promise<ApiResponse<UserInfo[]>> => {
  return instance.get('/admin/users/list/all?populate=roles,premium')
}

export const getUserDetail = (id: number): Promise<ApiResponse<UserInfo>> => {
  return instance.get(`/admin/users/get/${id}?populate=roles,premium`)
}

export const createUser = (data: { username: string; password: string; email: string; roles?: string[] }): Promise<ApiResponse<UserInfo>> => {
  return instance.post('/admin/users/create', data)
}

export const registerEmailAccount = (data: AdminEmailAccountCreateDTO): Promise<ApiResponse<UserInfo>> => {
  return instance.post('/admin/users/register/email-account', data)
}

export const updateUser = (id: number, data: UserUpdateDTO): Promise<ApiResponse<UserInfo>> => {
  return instance.post(`/admin/users/update/${id}`, data)
}

// 分页查询用户
export interface UserPageQueryDTO extends PageQueryDTO, OverviewFilters {
  userId?: number
  username?: string
  roleId?: number
  email?: string
}

export const pageUsers = (dto: UserPageQueryDTO): Promise<ApiResponse<PageResponse<UserInfo>>> => {
  return instance.post('/admin/users/page?populate=roles,premium', dto)
}

export const getUserStats = (): Promise<ApiResponse<UserStats>> => {
  return instance.get('/admin/users/stats')
}

// 商家用户分页（固定按商家角色筛选）
export interface MerchantUserPageQueryDTO extends PageQueryDTO {
  actualController?: string
  userId?: number
  username?: string
  email?: string
}

export const pageMerchantUsers = (
  dto: MerchantUserPageQueryDTO
): Promise<ApiResponse<PageResponse<MchUserVO>>> => {
  return instance.post('/admin/merchants/page?populate=roles,premium,image', dto)
}

export const getMerchantById = (id: number): Promise<ApiResponse<MchUserVO>> => {
  return instance.get(`/admin/merchants/get/${id}?populate=roles,premium,image`)
}

export const updateMerchantById = (id: number, dto: UserMchUpdateDTO): Promise<ApiResponse<MchUserVO>> => {
  return instance.post(`/admin/merchants/update/${id}`, dto)
}

export const setMerchantAppsVisible = (id: number, appsVisible: boolean): Promise<ApiResponse<MchUserVO>> => {
  return instance.put(`/admin/merchants/${id}/apps-visibility`, { appsVisible })
}

export const setMerchantActive = (id: number, isActive: number): Promise<ApiResponse<MchUserVO>> => {
  return instance.post('/admin/merchants/active', null, {
    params: {
      id,
      isActive,
    },
  })
}

export const searchUsers = (
  keyword: string,
  limit?: number,
  roleId?: number
): Promise<ApiResponse<UserInfo[]>> => {
  return instance.get('/admin/users/search', {
    params: {
      keyword,
      limit,
      roleId,
    },
  })
}

export const getSyncPaddleCustomersAfter = (): Promise<ApiResponse<string>> => {
  return instance.get('/admin/users/sync/paddle/customers/after')
}

// 同步 Paddle Customers
export interface SyncPaddleCustomersResult {
  after?: string
  created: number
}

export const syncPaddleCustomers = (
  params: { after?: string; perPage?: number; pages?: number } = {}
): Promise<ApiResponse<SyncPaddleCustomersResult>> => {
  const search = new URLSearchParams()
  if (params.after) search.append('after', params.after)
  if (typeof params.perPage === 'number') search.append('perPage', String(params.perPage))
  if (typeof params.pages === 'number') search.append('pages', String(params.pages))
  const q = search.toString()
  const url = q ? `/admin/users/sync/paddle/customers?${q}` : '/admin/users/sync/paddle/customers'
  return instance.post(url)
}

export const changeUserEmail = (dto: ChangeUserEmailDTO): Promise<ApiResponse<UserInfo>> => {
  return instance.post('/admin/users/change/email', dto)
}

export const mergeUserEmailEntitlements = (dto: ChangeUserEmailDTO & { targetUserId: number }): Promise<ApiResponse<UserInfo>> => {
  return instance.post('/admin/users/merge/email-entitlements', dto)
}
