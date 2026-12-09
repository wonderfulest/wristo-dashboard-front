import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api'
import type {
  Category,
  CategoryPageQuery,
  CategoryPageData,
  CreateCategoryDto,
  ProductTag,
  ProductTagMergePreview,
  ProductTagMutationPayload,
  ProductTagPageData,
  ProductTagPageQuery,
} from '@/types/category'

export const fetchCategoryPage = (params: CategoryPageQuery): Promise<ApiResponse<CategoryPageData>> => {
  return instance.get('/admin/categories/page?populate=image', { params })
}

export const createCategory = (data: CreateCategoryDto): Promise<ApiResponse<Category>> => {
  return instance.post('/admin/categories/create', data)
}

export const getCategory = (id: number): Promise<ApiResponse<Category>> => {
  return instance.get(`/admin/categories/${id}?populate=image`)
}

export const updateCategory = (id: number, data: Partial<Category>): Promise<ApiResponse<Category>> => {
  return instance.post(`/admin/categories/update/${id}`, data)
}

export interface CategoryMoveResult {
  sorts: Array<{ id: number; sort: number }>
  rebalanced: boolean
}

export const moveCategoryOrder = (
  id: number,
  data: { previousId: number | null; nextId: number | null },
): Promise<ApiResponse<CategoryMoveResult>> => {
  return instance.post(`/admin/categories/${id}/move`, data)
}

export const deleteCategory = (id: number): Promise<ApiResponse<void>> => {
  return instance.post(`/admin/categories/delete/${id}`)
}

export const permanentlyDeleteCategory = (id: number): Promise<ApiResponse<boolean>> => {
  return instance.post(`/admin/categories/permanent-delete/${id}`)
}

export const updateCategoryStatus = (id: number, isActive: number): Promise<ApiResponse<void>> => {
  return instance.post(`/admin/categories/active/${id}/${isActive}`)
}

export const fetchAllCategories = (): Promise<ApiResponse<Category[]>> => {
  return instance.get('/admin/categories/all')
}

export const fetchProductTagPage = (params: ProductTagPageQuery): Promise<ApiResponse<ProductTagPageData>> => {
  return instance.get('/admin/product-tags/page', { params })
}

export const createProductTag = (data: ProductTagMutationPayload): Promise<ApiResponse<ProductTag>> => {
  return instance.post('/admin/product-tags/create', data)
}

export const updateProductTag = (id: number, data: ProductTagMutationPayload): Promise<ApiResponse<ProductTag>> => {
  return instance.post(`/admin/product-tags/update/${id}`, data)
}

export const updateProductTagStatus = (id: number, status: number): Promise<ApiResponse<ProductTag>> => {
  return instance.post(`/admin/product-tags/status/${id}/${status}`)
}

export const previewProductTagMerge = (sourceId: number, targetId: number): Promise<ApiResponse<ProductTagMergePreview>> => {
  return instance.get(`/admin/product-tags/${sourceId}/merge-preview`, { params: { targetId } })
}

export const mergeProductTags = (sourceId: number, data: { targetId: number; confirmationToken: string; displayConfigSource?: string }): Promise<ApiResponse<ProductTagMergePreview>> => {
  return instance.post(`/admin/product-tags/${sourceId}/merge`, data)
}

/** Admin management needs inactive categories and saved image metadata, not the active-only /all selector. */
export const fetchCategoryCatalog = async (): Promise<Category[]> => {
  const categories: Category[] = []
  let pageNum = 1
  while (true) {
    const response = await fetchCategoryPage({ pageNum, pageSize: 100, orderBy: 'sort desc,id desc' })
    if (response.code !== 0 || !response.data) throw new Error(response.msg || '获取分类失败')
    categories.push(...response.data.list)
    if (pageNum >= response.data.pages || response.data.list.length === 0) return categories
    pageNum++
  }
}
