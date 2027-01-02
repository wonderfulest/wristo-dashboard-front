import instance from '@/config/axios'
import type { ApiResponse, PageResponse } from '@/types/api'
import type { Product, ProductBase, ProductPackagingLogQuery, ProductPackagingLogVO, ProductPageQuery, ProductReviewVO } from '@/types/product'

// 根据设备型号,分页查询未支持的应用列表,默认按下载量倒序
export interface UnSupportDevicePageQueryDTO {
  deviceId?: number
  pageNum: number
  pageSize: number
  orderBy?: string // e.g. 'download:desc'
}

export const fetchUnSupportByDevicePage = (
  params: UnSupportDevicePageQueryDTO
): Promise<ApiResponse<PageResponse<Product>>> => {
  return instance.post('/admin/products/page/device-un-support?populate=user', params)
}

export const fetchProductPage = (params: ProductPageQuery): Promise<ApiResponse<PageResponse<Product>>> => {
  // populate is read from the URL by the backend, not from the JSON body.
  const { populate, ...query } = params
  return instance.post('/admin/products/page', query, { params: { populate } })
}

export const searchPublicProductPageV2 = (
  keyword: string,
  pageNum: number = 1,
  pageSize: number = 24
): Promise<ApiResponse<PageResponse<ProductBase>>> => {
  return instance.get('/public/products/search/v2', {
    params: {
      keyword,
      pageNum,
      pageSize,
    }
  })
}

// 分页查询打包日志
export const getProductPackagingLogsPage = (params: ProductPackagingLogQuery): Promise<ApiResponse<PageResponse<ProductPackagingLogVO>>> => {
  return instance.post('/admin/products/packaging-log/page?populate=product,user', params)
} 

// 删除打包日志
export const deleteProductPackagingLog = (id: number): Promise<ApiResponse<void>> => {
  return instance.delete(`/admin/product-packaging-logs/${id}`)
}

// 重新提交打包任务到队列
export const requeueProductPackagingLog = (
  id: number,
  priority: number
): Promise<ApiResponse<void>> => {
  return instance.post(`/admin/product-packaging-logs/${id}/requeue`, null, {
    params: { priority }
  })
}

// 按设计 ID 创建新的产品 IQ 打包任务
export const createProductPackageTask = (
  designId: string,
  releaseVersion: string = ''
): Promise<ApiResponse<void>> => {
  return instance.post('/admin/product-packaging-logs/create-task', null, {
    params: { designId, releaseVersion }
  })
}

// 手动清理打包任务队列锁
export const clearProductPackagingQueueLock = (): Promise<ApiResponse<void>> => {
  return instance.delete('/admin/product-packaging-logs/queue/lock')
}

// 设置打包任务队列暂停开关
export const setProductPackagingQueuePause = (paused: boolean): Promise<ApiResponse<void>> => {
  return instance.post('/admin/product-packaging-logs/queue/pause', null, {
    params: { paused }
  })
}

// 获取打包任务队列列表
export const getProductPackagingQueue = (
  populate: string = 'product,user'
): Promise<ApiResponse<ProductPackagingLogVO[]>> => {
  return instance.get('/admin/product-packaging-logs/queue', {
    params: { populate }
  })
}

// 获取打包任务失败队列列表
export const getProductPackagingDeadQueue = (
  populate: string = 'product,user'
): Promise<ApiResponse<ProductPackagingLogVO[]>> => {
  return instance.get('/admin/product-packaging-logs/queue/dead', {
    params: { populate }
  })
}

// 仅移除失败队列项，保留打包历史记录
export const removeProductPackagingDeadQueueItem = (
  id: number
): Promise<ApiResponse<void>> => {
  return instance.delete(`/admin/product-packaging-logs/queue/dead/${id}`)
}

// 将失败队列中的任务重新提交到正常打包队列
export const requeueProductPackagingDeadQueueItem = (
  id: number,
  priority: number
): Promise<ApiResponse<void>> => {
  return instance.post(`/admin/product-packaging-logs/queue/dead/${id}/requeue`, null, {
    params: { priority }
  })
}

// 获取当前正在打包中的任务（基于队列锁标记）
export const getLockedProductPackagingTask = (
  populate: string = 'product,user'
): Promise<ApiResponse<ProductPackagingLogVO | null>> => {
  return instance.get('/admin/product-packaging-logs/queue/locked', {
    params: { populate }
  })
}

// 从打包任务队列中移除任务
export const removeProductPackagingQueueItem = (
  id: number
): Promise<ApiResponse<void>> => {
  return instance.delete(`/admin/product-packaging-logs/queue/${id}`)
}

// 更新打包任务优先级
export const updateProductPackagingQueuePriority = (
  id: number,
  priority: number
): Promise<ApiResponse<void>> => {
  return instance.post(`/admin/product-packaging-logs/queue/${id}/priority`, null, {
    params: { priority }
  })
}

// 查询单个产品
export const getProduct = (appId: number): Promise<ApiResponse<Product>> => {
  return instance.get(`/admin/products/get-by-appid/${appId}`)
}

export const getProductReviews = (appId: number): Promise<ApiResponse<ProductReviewVO[]>> => {
  return instance.get(`/admin/products/app/${appId}/reviews`)
}

export const replyProductReview = (reviewId: number, reply: string): Promise<ApiResponse<ProductReviewVO>> => {
  return instance.post(`/admin/products/reviews/${reviewId}/reply`, { reply })
}

// 更新产品
export const setProductHidden = (appId: number, hidden: boolean): Promise<ApiResponse<Product>> =>
  instance.post(`/admin/products/store-display/${appId}`, { storeVisibility: hidden ? 'HIDDEN' : 'VISIBLE' })

export const updateProduct = (appId: number, data: Partial<Product> & { paymentMethod?: string }): Promise<ApiResponse<Product>> => {
  return instance.post(`/admin/products/update/${appId}`, data)
}

// 更新产品状态
export const updateProductStatus = (appId: number, isActive: number): Promise<ApiResponse<Product>> => {
  return instance.post(`/admin/products/active/${appId}/${isActive}`)
}

// 切换产品上架/下架状态
export const toggleProductStatus = (appId: number, status: number): Promise<ApiResponse<boolean>> => {
  return instance.post(`/admin/products/status/${appId}/${status}`)
}

// 更新产品分类
export const updateProductCategories = (appId: number, categoryIds: number[]): Promise<ApiResponse<Product>> => {
  return instance.post(`/admin/products/category/${appId}`, { categoryIds })
}

// 添加分类
export const addProductCategory = (appId: number, categoryId: number): Promise<ApiResponse<Product>> => {
  return instance.post(`/admin/products/category/${appId}/add?categoryId=${categoryId}`)
}

// 删除分类
export const deleteProductCategory = (appId: number, categoryId: number): Promise<ApiResponse<Product>> => {
  return instance.post(`/admin/products/category/${appId}/delete?categoryId=${categoryId}`)
}

// 从所有应用中清空指定细分类；全部表盘不参与分类分配
export const manageCategoryForAllProducts = (categoryId: number): Promise<ApiResponse<number>> => {
  return instance.post(`/admin/products/category/all/${categoryId}`)
}

// 从佳明应用商城删除，同步清理 uuid 和 store url
export const deleteProductFromGarmin = (appId: number): Promise<ApiResponse<boolean>> => {
  return instance.post('/admin/products/delete-from-garmin', null, {
    params: { appId }
  })
}

// 一键下线某个设计师的所有产品
export const downAllProductsByUser = (userId: number): Promise<ApiResponse<boolean>> => {
  return instance.post(`/admin/products/down/${userId}`)
}

// 一键上架某个设计师的所有产品
export const upAllProductsByUser = (userId: number): Promise<ApiResponse<boolean>> => {
  return instance.post(`/admin/products/up/${userId}`)
}

// 转移应用所属用户（管理员接口）
export const transferProductOwner = (appId: number, newUserId: number): Promise<ApiResponse<boolean>> => {
  return instance.post(`/admin/products/transfer-owner/${appId}/${newUserId}`)
}

// 手动触发刷新产品的下载/购买次数（管理员）
export const refreshProductStats = (): Promise<ApiResponse<boolean>> => {
  return instance.post('/admin/products/stats/refresh')
}

// 将所有未删除应用的商城权重重置为默认值
export const resetAllProductStoreWeights = (): Promise<ApiResponse<number>> => {
  return instance.post('/admin/products/store-weight/reset-all')
}

// 分布式消费者的有效租约任务
export const getRunningProductPackagingTasks = (populate = 'product,user'): Promise<ApiResponse<ProductPackagingLogVO[]>> =>
  instance.get('/admin/product-packaging-logs/queue/running', { params: { populate } })

export const getProductPackagingQueuePause = (): Promise<ApiResponse<boolean>> =>
  instance.get('/admin/product-packaging-logs/queue/pause')

export const getProductPackagingQueueProtocol = (): Promise<ApiResponse<{ legacyWorkerActive: boolean }>> =>
  instance.get('/admin/product-packaging-logs/queue/protocol')


export interface PackagingChannel {
  queueId: string
  paused: boolean
  online: boolean
  lastSeenAt: number
  taskId: string | null
}

export const getPackagingChannels = (): Promise<ApiResponse<PackagingChannel[]>> =>
  instance.get('/admin/product-packaging-logs/queue/channels')

export const setPackagingChannelPause = (queueId: string, paused: boolean): Promise<ApiResponse<void>> =>
  instance.post(`/admin/product-packaging-logs/queue/channels/${encodeURIComponent(queueId)}/pause`, null, { params: { paused } })

export const deletePackagingChannel = (queueId: string): Promise<ApiResponse<void>> =>
  instance.delete(`/admin/product-packaging-logs/queue/channels/${encodeURIComponent(queueId)}`)

export const clearOfflinePackagingChannels = (): Promise<ApiResponse<number>> =>
  instance.delete('/admin/product-packaging-logs/queue/channels/offline')

// 按原试用时长批量更新全部未删除应用，单位：小时
export const batchUpdateProductTrialDuration = (data: {
  sourceTrialLasts: number
  targetTrialLasts: number
}): Promise<ApiResponse<number>> => {
  return instance.post('/admin/products/trial-duration/batch-update', data)
}

// 清空所有已结束记录，不受分页和筛选条件影响
export const clearFinishedProductPackagingLogs = (): Promise<ApiResponse<number>> => {
  return instance.delete('/admin/product-packaging-logs/finished')
}

// 清空失败队列，保留历史记录
export const clearProductPackagingDeadQueue = (): Promise<ApiResponse<number>> => {
  return instance.delete('/admin/product-packaging-logs/queue/dead')
}

// 清空历史佳明身份并提交新的 IQ 打包任务
export const resetGarminAndRepack = (appId: number): Promise<ApiResponse<void>> => {
  return instance.post(`/admin/products/${appId}/reset-garmin-and-repack`)
}

export const publishProductEarly = (appId: number): Promise<ApiResponse<string>> =>
  instance.post(`/admin/products/${appId}/publish-early`)

export const updateProductTags = (appId: number, tagIds: number[]): Promise<ApiResponse<Product>> => instance.post(`/admin/products/tags/${appId}`, {tagIds})
export const addProductTag = (appId: number, tagId: number): Promise<ApiResponse<Product>> => instance.post(`/admin/products/tags/${appId}/add`, {tagIds:[tagId]})
export const deleteProductTag = (appId: number, tagId: number): Promise<ApiResponse<Product>> => instance.post(`/admin/products/tags/${appId}/remove`, {tagIds:[tagId]})

export interface CategoryBatchResult { matchedCount: number; updatedCount: number; failures: Array<{ appId: number; reason: string }> }
export type CategoryBatchRequest = { operation: 'ADD' | 'REMOVE' | 'REPLACE'; categoryIds: number[] } & ({ appIds: number[]; filter?: never } | { appIds?: never; filter: ProductPageQuery })
export const batchUpdateProductCategories = (data: CategoryBatchRequest): Promise<ApiResponse<CategoryBatchResult>> => instance.post('/admin/products/categories/batch', data, { timeout: 300000 })

export interface PrgProgress {
  version: string | null
  ready: number
  total: number
}

export const getPrgProgress = (appId: number): Promise<ApiResponse<PrgProgress>> =>
  instance.get(`/admin/products/${appId}/prg-progress`)
